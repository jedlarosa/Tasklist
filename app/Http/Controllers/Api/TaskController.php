<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TaskResource;
use App\Models\Project;
use App\Models\SavedView;
use App\Models\Tag;
use App\Models\Task;
use App\Models\TaskAttachment;
use App\Models\TaskComment;
use App\Models\TaskList;
use App\Models\TaskStatus;
use App\Models\User;
use App\Models\WorkspaceMember;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use App\Services\TaskNotifier;
use App\Support\WorkspaceContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TaskController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        if (! $workspace) {
            return response()->json(['data' => []]);
        }

        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspace->id);

        $query = Task::with([
            'status',
            'project:id,workspace_id,owner_id,name,color',
            'list:id,name',
            'creator:id,name,username,profile_picture',
            'assignees:id,name,username,profile_picture',
            'tags:id,name,color',
            'subtasks.status',
            'subtasks.assignees:id,name,username,profile_picture',
        ])
            ->withCount(['subtasks', 'comments', 'attachments', 'timeScreenshots'])
            ->withSum('timeEntries as tracked_seconds', 'duration_seconds')
            ->where('workspace_id', $workspace->id)
            ->whereIn('project_id', $accessibleIds)
            ->whereNull('parent_id')
            ->where('is_archived', false);

        if ($projectId = $request->integer('project_id')) {
            $query->where('project_id', $projectId);
        }
        if ($listId = $request->integer('list_id')) {
            $query->where('task_list_id', $listId);
        }
        if ($statusId = $request->integer('status_id')) {
            $query->where('status_id', $statusId);
        }
        if ($priority = $request->query('priority')) {
            $query->where('priority', $priority);
        }
        if ($tagId = $request->integer('tag_id')) {
            $query->whereHas('tags', fn ($q) => $q->where('tags.id', $tagId));
        }
        if ($assigneeId = $request->integer('assignee_id')) {
            $query->whereHas('assignees', fn ($q) => $q->where('users.id', $assigneeId));
        }
        if ($request->boolean('mine')) {
            $query->whereHas('assignees', fn ($q) => $q->where('users.id', $user->id));
        }
        if ($request->boolean('unassigned')) {
            $query->doesntHave('assignees');
        }
        if ($request->boolean('overdue')) {
            $query->whereNull('completed_at')->whereDate('due_date', '<', today());
        }
        if ($request->boolean('completed')) {
            $query->whereNotNull('completed_at');
        }
        if ($search = trim((string) $request->query('search'))) {
            $query->where(fn ($q) => $q->where('title', 'like', "%{$search}%")->orWhere('description', 'like', "%{$search}%"));
        }

        $sortBy = in_array($request->query('sort_by'), ['position', 'due_date', 'priority', 'created_at', 'title'], true)
            ? $request->query('sort_by')
            : 'position';
        $sortDir = $request->query('sort_dir') === 'desc' ? 'desc' : 'asc';

        $tasks = $query->orderBy($sortBy, $sortDir)->paginate($request->integer('per_page', 50));

        return TaskResource::collection($tasks)->response();
    }

    public function store(Request $request, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);

        $validated = $request->validate([
            'task_list_id' => ['required', 'exists:task_lists,id'],
            'parent_id' => ['nullable', 'exists:tasks,id'],
            'status_id' => ['nullable', 'exists:task_statuses,id'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority' => ['nullable', 'in:urgent,high,normal,low'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'estimated_minutes' => ['nullable', 'integer', 'min:0'],
            'assignee_ids' => ['nullable', 'array'],
            'assignee_ids.*' => ['integer', 'exists:users,id'],
            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer', 'exists:tags,id'],
        ]);

        $list = TaskList::with('project')->findOrFail($validated['task_list_id']);
        abort_if($list->workspace_id !== $workspace->id, 403);
        Gate::authorize('create', [Task::class, $list->project]);

        $statusId = $validated['status_id'] ?? null;
        if ($statusId) {
            $status = TaskStatus::where('workspace_id', $workspace->id)->findOrFail($statusId);
        } else {
            $status = TaskStatus::where('workspace_id', $workspace->id)->orderByDesc('is_default')->orderBy('position')->first();
        }

        $assignedUserIds = [];

        $task = DB::transaction(function () use ($validated, $list, $workspace, $user, $status, &$assignedUserIds) {
            $maxPos = Task::where('task_list_id', $list->id)->where('status_id', $status?->id)->max('position') ?? -1;

            $task = Task::create([
                'workspace_id' => $workspace->id,
                'project_id' => $list->project_id,
                'task_list_id' => $list->id,
                'parent_id' => $validated['parent_id'] ?? null,
                'status_id' => $status?->id,
                'creator_id' => $user->id,
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'priority' => $validated['priority'] ?? 'normal',
                'start_date' => $validated['start_date'] ?? null,
                'due_date' => $validated['due_date'] ?? null,
                'estimated_minutes' => $validated['estimated_minutes'] ?? null,
                'position' => $maxPos + 1,
                'completed_at' => $status?->is_completed ? now() : null,
            ]);

            if (! empty($validated['assignee_ids'])) {
                $assignedUserIds = WorkspaceMember::where('workspace_id', $workspace->id)
                    ->whereIn('user_id', $validated['assignee_ids'])
                    ->pluck('user_id')
                    ->all();
                $task->assignees()->sync($assignedUserIds);
            }

            if (! empty($validated['tag_ids'])) {
                $validTagIds = Tag::where('workspace_id', $workspace->id)->whereIn('id', $validated['tag_ids'])->pluck('id')->all();
                $task->tags()->sync($validTagIds);
            }

            return $task;
        });

        $logger->logTask($task, $user, 'task_created', "Created task \"{$task->title}\"");

        if ($assignedUserIds !== []) {
            $notifier->sendToUsers(
                User::whereIn('id', $assignedUserIds)->get(),
                $task,
                $user,
                'assigned',
                "{$user->name} assigned you to \"{$task->title}\""
            );
        }

        $task->load(['status', 'project:id,name,color', 'list:id,name', 'creator:id,name,username,profile_picture', 'assignees:id,name,username,profile_picture', 'tags:id,name,color', 'subtasks']);

        return response()->json(['data' => new TaskResource($task)], 201);
    }

    public function show(Task $task): JsonResponse
    {
        Gate::authorize('view', $task);

        $task->load([
            'status',
            'project:id,workspace_id,owner_id,name,color',
            'project.lists:id,project_id,name',
            'list:id,name',
            'creator:id,name,username,profile_picture',
            'assignees:id,name,username,profile_picture',
            'tags:id,name,color',
            'subtasks.status',
            'subtasks.assignees:id,name,username,profile_picture',
            'comments.user:id,name,username,profile_picture',
            'attachments.user:id,name,username',
            'activities.user:id,name,username',
            'timeEntries.user:id,name,username,profile_picture',
            'timeEntries.screenshots.user:id,name,username,profile_picture',
            'timeScreenshots.user:id,name,username,profile_picture',
        ]);

        return response()->json(['data' => new TaskResource($task)]);
    }

    public function update(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('update', $task);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'task_list_id' => ['sometimes', 'exists:task_lists,id'],
            'status_id' => ['sometimes', 'exists:task_statuses,id'],
            'priority' => ['sometimes', 'in:urgent,high,normal,low'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'estimated_minutes' => ['nullable', 'integer', 'min:0'],
            'actual_minutes' => ['nullable', 'integer', 'min:0'],
            'is_archived' => ['sometimes', 'boolean'],
            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer', 'exists:tags,id'],
        ]);

        if (isset($validated['task_list_id'])) {
            $newList = TaskList::where('workspace_id', $task->workspace_id)->findOrFail($validated['task_list_id']);
            $validated['project_id'] = $newList->project_id;
        }

        $oldStatusId = $task->status_id;
        $oldStatusName = $task->status?->name ?? 'None';
        $oldPriority = $task->priority;
        $oldDueDate = $task->due_date?->toDateString();

        $newStatus = null;
        if (isset($validated['status_id'])) {
            $newStatus = TaskStatus::where('workspace_id', $task->workspace_id)->findOrFail($validated['status_id']);
            $validated['completed_at'] = $newStatus->is_completed ? ($task->completed_at ?? now()) : null;
        }

        $task->update($validated);

        if (array_key_exists('tag_ids', $validated)) {
            $validTagIds = Tag::where('workspace_id', $task->workspace_id)->whereIn('id', $validated['tag_ids'] ?? [])->pluck('id')->all();
            $task->tags()->sync($validTagIds);
        }

        $actor = $request->user();

        if ($newStatus && $oldStatusId !== $newStatus->id) {
            $eventType = $newStatus->is_completed ? 'completed' : 'status_changed';
            $logger->logTask($task, $actor, 'status_changed', "Changed status from {$oldStatusName} to {$newStatus->name}");
            $notifier->notifyStakeholders(
                $task,
                $actor,
                $eventType,
                "{$actor->name} changed status of \"{$task->title}\" from {$oldStatusName} to {$newStatus->name}"
            );
        } elseif (isset($validated['priority']) && $oldPriority !== $task->priority) {
            $logger->logTask($task, $actor, 'priority_changed', "Changed priority from {$oldPriority} to {$task->priority}");
            $notifier->notifyStakeholders(
                $task,
                $actor,
                'priority_changed',
                "{$actor->name} changed priority of \"{$task->title}\" from {$oldPriority} to {$task->priority}"
            );
        } elseif (array_key_exists('due_date', $validated) && $oldDueDate !== ($validated['due_date'] ?? null)) {
            $logger->logTask($task, $actor, 'due_date_changed', 'Updated due date', [
                'from' => $oldDueDate,
                'to' => $validated['due_date'] ?? null,
            ]);
            $notifier->notifyStakeholders(
                $task,
                $actor,
                'due_date_changed',
                "{$actor->name} updated the due date on \"{$task->title}\""
            );
        } else {
            $logger->logTask($task, $actor, 'task_updated', "Updated task \"{$task->title}\"");
            $notifier->notifyStakeholders(
                $task,
                $actor,
                'task_updated',
                "{$actor->name} updated \"{$task->title}\""
            );
        }

        $task->load(['status', 'project:id,name,color', 'list:id,name', 'creator:id,name,username,profile_picture', 'assignees:id,name,username,profile_picture', 'tags:id,name,color', 'subtasks.status', 'subtasks.assignees']);

        return response()->json(['data' => new TaskResource($task)]);
    }

    public function destroy(Task $task): JsonResponse
    {
        Gate::authorize('delete', $task);
        $task->delete();

        return response()->json(['message' => 'Task deleted.']);
    }

    public function duplicate(Request $request, Task $task, ActivityLogger $logger): JsonResponse
    {
        Gate::authorize('create', [Task::class, $task->project]);

        $copy = DB::transaction(function () use ($task, $request) {
            $maxPos = Task::where('task_list_id', $task->task_list_id)->where('status_id', $task->status_id)->max('position') ?? 0;

            $copy = $task->replicate(['completed_at']);
            $copy->title = $task->title.' (Copy)';
            $copy->creator_id = $request->user()->id;
            $copy->position = $maxPos + 1;
            $copy->completed_at = null;
            $copy->save();

            $copy->assignees()->sync($task->assignees()->pluck('users.id')->all());
            $copy->tags()->sync($task->tags()->pluck('tags.id')->all());

            return $copy;
        });

        $logger->logTask($copy, $request->user(), 'task_created', "Duplicated from \"{$task->title}\"");
        $copy->load(['status', 'project:id,name,color', 'list:id,name', 'creator:id,name,username,profile_picture', 'assignees:id,name,username,profile_picture', 'tags:id,name,color', 'subtasks']);

        return response()->json(['data' => new TaskResource($copy)], 201);
    }

    public function updateStatus(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('changeStatus', $task);

        $validated = $request->validate([
            'status_id' => ['required', 'exists:task_statuses,id'],
            'position' => ['nullable', 'integer', 'min:0'],
        ]);

        $status = TaskStatus::where('workspace_id', $task->workspace_id)->findOrFail($validated['status_id']);
        $oldStatusName = $task->status?->name ?? 'None';

        $task->update([
            'status_id' => $status->id,
            'position' => $validated['position'] ?? $task->position,
            'completed_at' => $status->is_completed ? ($task->completed_at ?? now()) : null,
        ]);

        $actor = $request->user();
        $logger->logTask($task, $actor, 'status_changed', "Changed status from {$oldStatusName} to {$status->name}");
        $notifier->notifyStakeholders(
            $task,
            $actor,
            $status->is_completed ? 'completed' : 'status_changed',
            "{$actor->name} changed status of \"{$task->title}\" from {$oldStatusName} to {$status->name}"
        );

        return response()->json(['data' => new TaskResource($task->fresh(['status', 'assignees', 'tags', 'project', 'list']))]);
    }

    public function updatePriority(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('changePriority', $task);

        $validated = $request->validate([
            'priority' => ['required', 'in:urgent,high,normal,low'],
        ]);

        $old = $task->priority;
        $task->update(['priority' => $validated['priority']]);

        $actor = $request->user();
        $logger->logTask($task, $actor, 'priority_changed', "Changed priority from {$old} to {$validated['priority']}");
        $notifier->notifyStakeholders(
            $task,
            $actor,
            'priority_changed',
            "{$actor->name} changed priority of \"{$task->title}\" from {$old} to {$validated['priority']}"
        );

        return response()->json(['data' => new TaskResource($task->fresh(['status', 'assignees', 'tags']))]);
    }

    public function updateAssignees(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('assign', $task);

        $validated = $request->validate([
            'assignee_ids' => ['required', 'array'],
            'assignee_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $validUserIds = WorkspaceMember::where('workspace_id', $task->workspace_id)
            ->whereIn('user_id', $validated['assignee_ids'])
            ->pluck('user_id')
            ->all();

        $existingIds = $task->assignees()->pluck('users.id')->all();
        $newlyAddedIds = array_diff($validUserIds, $existingIds);

        $task->assignees()->sync($validUserIds);

        $actor = $request->user();
        if ($newlyAddedIds !== []) {
            $notifier->sendToUsers(
                User::whereIn('id', $newlyAddedIds)->get(),
                $task,
                $actor,
                'assigned',
                "{$actor->name} assigned you to \"{$task->title}\""
            );
        }

        $logger->logTask($task, $actor, 'assignees_changed', 'Updated task assignees');

        return response()->json(['data' => new TaskResource($task->fresh(['assignees', 'status', 'tags']))]);
    }

    public function reorder(Request $request, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        $validated = $request->validate([
            'status_id' => ['required', 'exists:task_statuses,id'],
            'ordered_ids' => ['required', 'array'],
            'ordered_ids.*' => ['integer', 'exists:tasks,id'],
        ]);

        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);

        $status = TaskStatus::where('workspace_id', $workspace->id)->findOrFail($validated['status_id']);
        $movedTasks = [];

        DB::transaction(function () use ($validated, $status, $workspace, &$movedTasks) {
            foreach ($validated['ordered_ids'] as $position => $taskId) {
                $task = Task::with('status')->where('workspace_id', $workspace->id)->find($taskId);
                if ($task && Gate::allows('changeStatus', $task)) {
                    $oldStatusId = $task->status_id;
                    $oldStatusName = $task->status?->name ?? 'None';

                    $task->update([
                        'status_id' => $status->id,
                        'position' => $position,
                        'completed_at' => $status->is_completed ? ($task->completed_at ?? now()) : null,
                    ]);

                    if ($oldStatusId !== $status->id) {
                        $movedTasks[] = ['task' => $task, 'old_status' => $oldStatusName];
                    }
                }
            }
        });

        foreach ($movedTasks as $item) {
            $movedTask = $item['task']->fresh(['status', 'assignees', 'creator', 'project', 'list']);
            $oldStatusName = $item['old_status'];
            $logger->logTask($movedTask, $user, 'status_changed', "Changed status from {$oldStatusName} to {$status->name}");
            $notifier->notifyStakeholders(
                $movedTask,
                $user,
                $status->is_completed ? 'completed' : 'status_changed',
                "{$user->name} moved \"{$movedTask->title}\" from {$oldStatusName} to {$status->name}"
            );
        }

        return response()->json(['message' => 'Tasks reordered.']);
    }

    public function bulk(Request $request, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        $validated = $request->validate([
            'task_ids' => ['required', 'array', 'min:1'],
            'task_ids.*' => ['integer', 'exists:tasks,id'],
            'action' => ['required', 'in:status,assign,delete'],
            'status_id' => ['required_if:action,status', 'nullable', 'exists:task_statuses,id'],
            'assignee_ids' => ['required_if:action,assign', 'nullable', 'array'],
            'assignee_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);

        $tasks = Task::where('workspace_id', $workspace->id)->whereIn('id', $validated['task_ids'])->get();
        $statusUpdated = [];
        $newlyAssigned = [];

        DB::transaction(function () use ($tasks, $validated, $workspace, $user, $logger, &$statusUpdated, &$newlyAssigned) {
            foreach ($tasks as $task) {
                if ($validated['action'] === 'status' && Gate::allows('changeStatus', $task)) {
                    $status = TaskStatus::where('workspace_id', $workspace->id)->findOrFail($validated['status_id']);
                    $task->update([
                        'status_id' => $status->id,
                        'completed_at' => $status->is_completed ? ($task->completed_at ?? now()) : null,
                    ]);
                    $logger->logTask($task, $user, 'status_changed', "Bulk updated status to {$status->name}");
                    $statusUpdated[] = ['task' => $task, 'status' => $status];
                } elseif ($validated['action'] === 'assign' && Gate::allows('assign', $task)) {
                    $validUserIds = WorkspaceMember::where('workspace_id', $workspace->id)
                        ->whereIn('user_id', $validated['assignee_ids'] ?? [])
                        ->pluck('user_id')
                        ->all();
                    $existingIds = $task->assignees()->pluck('users.id')->all();
                    $addedIds = array_diff($validUserIds, $existingIds);
                    $task->assignees()->syncWithoutDetaching($validUserIds);
                    $logger->logTask($task, $user, 'assignees_changed', 'Bulk assigned users');
                    if ($addedIds !== []) {
                        $newlyAssigned[] = ['task' => $task, 'user_ids' => $addedIds];
                    }
                } elseif ($validated['action'] === 'delete' && Gate::allows('delete', $task)) {
                    $task->delete();
                }
            }
        });

        foreach ($statusUpdated as $entry) {
            $updatedTask = $entry['task']->fresh(['status', 'assignees', 'creator', 'project', 'list']);
            $status = $entry['status'];
            $notifier->notifyStakeholders(
                $updatedTask,
                $user,
                $status->is_completed ? 'completed' : 'status_changed',
                "{$user->name} changed status of \"{$updatedTask->title}\" to {$status->name}"
            );
        }

        foreach ($newlyAssigned as $entry) {
            $assignedTask = $entry['task']->fresh(['status', 'assignees', 'project', 'list']);
            $notifier->sendToUsers(
                User::whereIn('id', $entry['user_ids'])->get(),
                $assignedTask,
                $user,
                'assigned',
                "{$user->name} assigned you to \"{$assignedTask->title}\""
            );
        }

        return response()->json(['message' => 'Bulk action applied.']);
    }

    public function storeSubtask(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('create', [Task::class, $task->project]);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'priority' => ['nullable', 'in:urgent,high,normal,low'],
            'due_date' => ['nullable', 'date'],
        ]);

        $defaultStatus = TaskStatus::where('workspace_id', $task->workspace_id)->orderByDesc('is_default')->orderBy('position')->first();
        $maxPos = $task->subtasks()->max('position') ?? -1;

        $subtask = Task::create([
            'workspace_id' => $task->workspace_id,
            'project_id' => $task->project_id,
            'task_list_id' => $task->task_list_id,
            'parent_id' => $task->id,
            'status_id' => $defaultStatus?->id,
            'creator_id' => $request->user()->id,
            'title' => $validated['title'],
            'priority' => $validated['priority'] ?? 'normal',
            'due_date' => $validated['due_date'] ?? null,
            'position' => $maxPos + 1,
        ]);

        $actor = $request->user();
        $logger->logTask($task, $actor, 'subtask_added', "Added subtask \"{$subtask->title}\"");
        $notifier->notifyStakeholders(
            $task,
            $actor,
            'subtask_added',
            "{$actor->name} added subtask \"{$subtask->title}\" to \"{$task->title}\""
        );

        return response()->json(['data' => new TaskResource($subtask->load('status', 'assignees'))], 201);
    }

    public function storeComment(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('comment', $task);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
        ]);

        preg_match_all('/@([a-zA-Z0-9_-]+)/', $validated['body'], $matches);
        $mentionedUsernames = array_unique($matches[1] ?? []);

        $mentionedUsers = empty($mentionedUsernames)
            ? collect()
            : User::whereIn('username', $mentionedUsernames)
                ->whereHas('workspaces', fn ($q) => $q->where('workspaces.id', $task->workspace_id))
                ->get();

        $comment = TaskComment::create([
            'task_id' => $task->id,
            'user_id' => $request->user()->id,
            'body' => $validated['body'],
            'mentions' => $mentionedUsers->pluck('id')->values()->all(),
        ]);

        $actor = $request->user();
        if ($mentionedUsers->isNotEmpty()) {
            $notifier->sendToUsers(
                $mentionedUsers,
                $task,
                $actor,
                'mentioned',
                "{$actor->name} mentioned you on \"{$task->title}\""
            );
        }

        $notifier->notifyStakeholders(
            $task,
            $actor,
            'commented',
            "{$actor->name} commented on \"{$task->title}\"",
            [],
            $mentionedUsers->pluck('id')->all()
        );

        $logger->logTask($task, $actor, 'comment_added', 'Added a comment');

        $comment->load('user:id,name,username,profile_picture');

        return response()->json(['data' => $comment], 201);
    }

    public function updateComment(Request $request, TaskComment $comment): JsonResponse
    {
        abort_if($comment->user_id !== $request->user()->id, 403);

        $validated = $request->validate(['body' => ['required', 'string', 'max:5000']]);
        $comment->update(['body' => $validated['body'], 'edited_at' => now()]);

        return response()->json(['data' => $comment->load('user:id,name,username,profile_picture')]);
    }

    public function destroyComment(Request $request, TaskComment $comment): JsonResponse
    {
        abort_if($comment->user_id !== $request->user()->id, 403);
        $comment->delete();

        return response()->json(['message' => 'Comment deleted.']);
    }

    public function storeAttachment(Request $request, Task $task, ActivityLogger $logger, TaskNotifier $notifier): JsonResponse
    {
        Gate::authorize('attach', $task);

        $request->validate([
            'file' => ['required', 'file', 'max:10240'],
        ]);

        $file = $request->file('file');
        $path = $file->store("attachments/workspace-{$task->workspace_id}", 'local');

        $attachment = TaskAttachment::create([
            'task_id' => $task->id,
            'user_id' => $request->user()->id,
            'original_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize(),
        ]);

        $actor = $request->user();
        $logger->logTask($task, $actor, 'attachment_added', "Uploaded {$attachment->original_name}");
        $notifier->notifyStakeholders(
            $task,
            $actor,
            'attachment_added',
            "{$actor->name} uploaded \"{$attachment->original_name}\" on \"{$task->title}\""
        );

        return response()->json([
            'data' => [
                'id' => $attachment->id,
                'original_name' => $attachment->original_name,
                'mime_type' => $attachment->mime_type,
                'file_size' => $attachment->file_size,
                'created_at' => $attachment->created_at?->toISOString(),
                'download_url' => route('api.attachments.download', $attachment->id),
            ],
        ], 201);
    }

    public function downloadAttachment(TaskAttachment $attachment): StreamedResponse
    {
        Gate::authorize('view', $attachment->task);
        abort_unless(Storage::disk('local')->exists($attachment->file_path), 404);

        return Storage::disk('local')->download($attachment->file_path, $attachment->original_name);
    }

    public function destroyAttachment(TaskAttachment $attachment): JsonResponse
    {
        Gate::authorize('attach', $attachment->task);
        Storage::disk('local')->delete($attachment->file_path);
        $attachment->delete();

        return response()->json(['message' => 'Attachment deleted.']);
    }

    public function indexSavedViews(Request $request): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        if (! $workspace) {
            return response()->json(['data' => []]);
        }

        $views = SavedView::where('workspace_id', $workspace->id)
            ->when($request->integer('project_id'), fn ($q, $pid) => $q->where(fn ($sub) => $sub->where('project_id', $pid)->orWhereNull('project_id')))
            ->where(fn ($q) => $q->where('user_id', $user->id)->orWhere('is_shared', true))
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $views]);
    }

    public function storeSavedView(Request $request): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'project_id' => ['nullable', 'integer', 'exists:projects,id'],
            'view_type' => ['required', 'in:list,kanban,calendar'],
            'filters' => ['nullable', 'array'],
            'sort' => ['nullable', 'array'],
            'group_by' => ['nullable', 'string', 'max:40'],
            'is_shared' => ['boolean'],
        ]);

        if (! empty($validated['project_id'])) {
            $project = Project::where('workspace_id', $workspace->id)->findOrFail($validated['project_id']);
            Gate::authorize('view', $project);
        }

        $view = SavedView::create([
            'workspace_id' => $workspace->id,
            'user_id' => $user->id,
            ...$validated,
        ]);

        return response()->json(['data' => $view], 201);
    }

    public function updateSavedView(Request $request, SavedView $savedView, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace || $savedView->workspace_id !== $workspace->id, 404);
        abort_unless(
            $savedView->user_id === $user->id || $permissionService->hasWorkspacePermission($user, $workspace, 'manage_workspace_settings'),
            403
        );

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:80'],
            'view_type' => ['sometimes', 'in:list,kanban,calendar'],
            'filters' => ['nullable', 'array'],
            'sort' => ['nullable', 'array'],
            'group_by' => ['nullable', 'string', 'max:40'],
            'is_shared' => ['sometimes', 'boolean'],
        ]);

        $savedView->update($validated);

        return response()->json(['data' => $savedView]);
    }

    public function destroySavedView(Request $request, SavedView $savedView, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace || $savedView->workspace_id !== $workspace->id, 404);
        abort_unless(
            $savedView->user_id === $user->id || $permissionService->hasWorkspacePermission($user, $workspace, 'manage_workspace_settings'),
            403
        );

        $savedView->delete();

        return response()->json(['message' => 'Saved view deleted.']);
    }
}
