<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProjectResource;
use App\Http\Resources\TaskResource;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectTemplate;
use App\Models\SavedView;
use App\Models\Task;
use App\Models\TaskList;
use App\Models\User;
use App\Models\WorkspaceMember;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use App\Support\WorkspaceContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): Response
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        Gate::authorize('viewAny', [Project::class, $workspace]);

        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspace->id);

        $projects = Project::with(['owner:id,name,username,profile_picture', 'lists'])
            ->withCount([
                'tasks as tasks_count' => fn ($q) => $q->whereNull('parent_id'),
                'tasks as completed_tasks_count' => fn ($q) => $q->whereNull('parent_id')->whereNotNull('completed_at'),
            ])
            ->where('workspace_id', $workspace->id)
            ->whereIn('id', $accessibleIds)
            ->when(! $request->boolean('archived'), fn ($q) => $q->where('is_archived', false))
            ->latest()
            ->get();

        $templates = ProjectTemplate::where('workspace_id', $workspace->id)->get();
        $workspaceMembers = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspace->id)
            ->get()
            ->pluck('user')
            ->filter()
            ->values();

        return Inertia::render('Projects/Index', [
            'projects' => ProjectResource::collection($projects)->resolve(),
            'templates' => $templates,
            'workspaceMembers' => $workspaceMembers,
            'showArchived' => $request->boolean('archived'),
        ]);
    }

    public function show(Request $request, Project $project, PermissionService $permissionService): Response
    {
        Gate::authorize('view', $project);
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace || $project->workspace_id !== $workspace->id, 404);

        $project->load([
            'owner:id,name,username,profile_picture',
            'members:id,name,username,email,profile_picture',
            'lists' => fn ($q) => $q->where('is_archived', false)
                ->withCount([
                    'tasks as tasks_count' => fn ($t) => $t->whereNull('parent_id')->where('is_archived', false),
                    'tasks as completed_tasks_count' => fn ($t) => $t->whereNull('parent_id')->where('is_archived', false)->whereNotNull('completed_at'),
                ])
                ->orderBy('position'),
        ]);

        $activeListId = $request->integer('list_id') ?: null;

        $tasks = Task::with([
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
            ->where('project_id', $project->id)
            ->whereNull('parent_id')
            ->where('is_archived', false)
            ->when($activeListId, fn ($q) => $q->where('task_list_id', $activeListId))
            ->orderBy('position')
            ->get();

        $workspaceMembers = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspace->id)
            ->get()
            ->pluck('user')
            ->filter()
            ->values();

        $savedViews = SavedView::where('workspace_id', $workspace->id)
            ->where(fn ($q) => $q->where('project_id', $project->id)->orWhereNull('project_id'))
            ->where(fn ($q) => $q->where('user_id', $user->id)->orWhere('is_shared', true))
            ->get();

        return Inertia::render('Projects/Show', [
            'project' => (new ProjectResource($project))->resolve(),
            'tasks' => TaskResource::collection($tasks)->resolve(),
            'workspaceMembers' => $workspaceMembers,
            'tags' => $workspace->tags()->orderBy('name')->get(),
            'savedViews' => $savedViews,
            'activeListId' => $activeListId,
            'initialView' => $request->query('view', 'list'),
            'projectPermissions' => [
                'can_edit_project' => $permissionService->hasProjectPermission($user, $project, 'edit_projects'),
                'can_delete_project' => $permissionService->hasProjectPermission($user, $project, 'delete_projects'),
                'can_manage_members' => $permissionService->hasProjectPermission($user, $project, 'manage_project_members'),
                'can_create_lists' => $permissionService->hasProjectPermission($user, $project, 'create_lists'),
                'can_edit_lists' => $permissionService->hasProjectPermission($user, $project, 'edit_lists'),
                'can_delete_lists' => $permissionService->hasProjectPermission($user, $project, 'delete_lists'),
                'can_create_tasks' => $permissionService->hasProjectPermission($user, $project, 'create_tasks'),
                'can_edit_tasks' => $permissionService->hasProjectPermission($user, $project, 'edit_tasks'),
                'can_delete_tasks' => $permissionService->hasProjectPermission($user, $project, 'delete_tasks'),
            ],
        ]);
    }

    public function store(Request $request, ActivityLogger $logger): RedirectResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        Gate::authorize('create', [Project::class, $workspace]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'icon' => ['nullable', 'string', 'max:50'],
            'color' => ['nullable', 'string', 'max:20'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'template_id' => ['nullable', 'exists:project_templates,id'],
            'initial_lists' => ['nullable', 'array'],
            'initial_lists.*' => ['string', 'max:100'],
        ]);

        $project = DB::transaction(function () use ($validated, $workspace, $user) {
            $project = Project::create([
                'workspace_id' => $workspace->id,
                'owner_id' => $user->id,
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'icon' => $validated['icon'] ?? 'folder',
                'color' => $validated['color'] ?? '#465fff',
                'status' => 'active',
                'start_date' => $validated['start_date'] ?? null,
                'due_date' => $validated['due_date'] ?? null,
            ]);

            ProjectMember::create([
                'project_id' => $project->id,
                'user_id' => $user->id,
                'role' => 'admin',
            ]);

            $listNames = ['General', 'Backlog'];
            if (! empty($validated['template_id'])) {
                $template = ProjectTemplate::where('workspace_id', $workspace->id)
                    ->find($validated['template_id']);
                if ($template && ! empty($template->default_lists)) {
                    $listNames = $template->default_lists;
                }
            } elseif (! empty($validated['initial_lists'])) {
                $listNames = $validated['initial_lists'];
            }

            foreach (array_values($listNames) as $idx => $listName) {
                TaskList::create([
                    'workspace_id' => $workspace->id,
                    'project_id' => $project->id,
                    'name' => $listName,
                    'position' => $idx,
                ]);
            }

            return $project;
        });

        $logger->log($workspace->id, $project->id, null, $user, 'project_created', "Created project {$project->name}");

        return redirect()->route('projects.show', $project->id)->with('success', 'Project created.');
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        Gate::authorize('update', $project);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'color' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:active,on_hold,completed,archived'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'is_archived' => ['boolean'],
        ]);

        $project->update($validated);

        return back()->with('success', 'Project updated.');
    }

    public function destroy(Project $project): RedirectResponse
    {
        Gate::authorize('delete', $project);
        $project->delete();

        return redirect()->route('projects.index')->with('success', 'Project deleted.');
    }

    public function duplicate(Request $request, Project $project, ActivityLogger $logger): RedirectResponse
    {
        Gate::authorize('view', $project);
        $workspace = $project->workspace;
        Gate::authorize('create', [Project::class, $workspace]);

        $copy = DB::transaction(function () use ($project, $request) {
            $copy = Project::create([
                'workspace_id' => $project->workspace_id,
                'owner_id' => $request->user()->id,
                'name' => $project->name.' (Copy)',
                'description' => $project->description,
                'icon' => $project->icon,
                'color' => $project->color,
                'status' => 'active',
                'start_date' => $project->start_date,
                'due_date' => $project->due_date,
                'is_archived' => false,
            ]);

            ProjectMember::create([
                'project_id' => $copy->id,
                'user_id' => $request->user()->id,
                'role' => 'admin',
            ]);

            foreach ($project->projectMembers()->where('user_id', '!=', $request->user()->id)->get() as $member) {
                ProjectMember::create([
                    'project_id' => $copy->id,
                    'user_id' => $member->user_id,
                    'role' => $member->role,
                    'permission_overrides' => $member->permission_overrides,
                ]);
            }

            $lists = $project->lists()->where('is_archived', false)->orderBy('position')->get();
            if ($lists->isEmpty()) {
                TaskList::create([
                    'workspace_id' => $copy->workspace_id,
                    'project_id' => $copy->id,
                    'name' => 'General',
                    'position' => 0,
                ]);
            } else {
                foreach ($lists as $idx => $list) {
                    TaskList::create([
                        'workspace_id' => $copy->workspace_id,
                        'project_id' => $copy->id,
                        'name' => $list->name,
                        'description' => $list->description,
                        'color' => $list->color,
                        'position' => $idx,
                    ]);
                }
            }

            return $copy;
        });

        $logger->log(
            $copy->workspace_id,
            $copy->id,
            null,
            $request->user(),
            'project_created',
            "Duplicated project from {$project->name}"
        );

        return redirect()->route('projects.show', $copy->id)->with('success', "Duplicated \"{$project->name}\".");
    }

    public function reorderLists(Request $request, Project $project): RedirectResponse
    {
        Gate::authorize('update', $project);

        $validated = $request->validate([
            'list_ids' => ['required', 'array', 'min:1'],
            'list_ids.*' => ['integer', 'exists:task_lists,id'],
        ]);

        DB::transaction(function () use ($project, $validated) {
            foreach (array_values($validated['list_ids']) as $pos => $listId) {
                TaskList::where('project_id', $project->id)
                    ->where('id', $listId)
                    ->update(['position' => $pos]);
            }
        });

        return back()->with('success', 'List order updated.');
    }

    public function storeTemplate(Request $request, Project $project): RedirectResponse
    {
        Gate::authorize('view', $project);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        ProjectTemplate::create([
            'workspace_id' => $project->workspace_id,
            'created_by' => $request->user()->id,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? $project->description,
            'icon' => $project->icon,
            'color' => $project->color,
            'default_lists' => $project->lists()->pluck('name')->values()->all() ?: ['General'],
        ]);

        return back()->with('success', 'Saved as project template.');
    }

    public function addMember(Request $request, Project $project): RedirectResponse
    {
        Gate::authorize('manageMembers', $project);

        $validated = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'role' => ['required', 'in:admin,manager,member,viewer'],
            'permission_overrides' => ['nullable', 'array'],
        ]);

        $isWorkspaceMember = WorkspaceMember::where('workspace_id', $project->workspace_id)
            ->where('user_id', $validated['user_id'])
            ->exists();

        if (! $isWorkspaceMember) {
            return back()->with('error', 'User must be a workspace member before joining a project.');
        }

        ProjectMember::updateOrCreate(
            ['project_id' => $project->id, 'user_id' => $validated['user_id']],
            [
                'role' => $validated['role'],
                'permission_overrides' => $validated['permission_overrides'] ?? null,
            ]
        );

        return back()->with('success', 'Project member updated.');
    }

    public function removeMember(Project $project, User $user): RedirectResponse
    {
        Gate::authorize('manageMembers', $project);

        if ($project->owner_id === $user->id) {
            return back()->with('error', 'Cannot remove the project owner.');
        }

        ProjectMember::where('project_id', $project->id)->where('user_id', $user->id)->delete();

        return back()->with('success', 'Project member removed.');
    }

    public function storeList(Request $request, Project $project): RedirectResponse
    {
        Gate::authorize('create', [TaskList::class, $project]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $maxPos = $project->lists()->max('position') ?? -1;

        $project->lists()->create([
            'workspace_id' => $project->workspace_id,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'color' => $validated['color'] ?? null,
            'position' => $maxPos + 1,
        ]);

        return back()->with('success', 'List created.');
    }

    public function updateList(Request $request, TaskList $list): RedirectResponse
    {
        Gate::authorize('update', $list);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_archived' => ['boolean'],
        ]);

        $list->update($validated);

        return back()->with('success', 'List updated.');
    }

    public function destroyList(TaskList $list): RedirectResponse
    {
        Gate::authorize('delete', $list);
        $list->delete();

        return back()->with('success', 'List deleted.');
    }
}
