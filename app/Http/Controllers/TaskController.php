<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProjectResource;
use App\Http\Resources\TaskResource;
use App\Models\Project;
use App\Models\SavedView;
use App\Models\Task;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;
use App\Services\WorkspaceService;
use App\Support\WorkspaceContext;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): Response
    {
        return $this->renderTaskList($request, $permissionService, false);
    }

    public function myTasks(Request $request, PermissionService $permissionService): Response
    {
        return $this->renderTaskList($request, $permissionService, true);
    }

    public function calendar(Request $request, PermissionService $permissionService, WorkspaceService $workspaceService): Response
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user) ?? $workspaceService->createWorkspace($user, [
            'name' => "{$user->name}'s Workspace",
        ]);

        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspace->id);

        $projects = Project::with('lists:id,project_id,name')
            ->where('workspace_id', $workspace->id)
            ->whereIn('id', $accessibleIds)
            ->where('is_archived', false)
            ->get();

        $tasks = Task::with([
            'status',
            'project:id,workspace_id,owner_id,name,color',
            'list:id,name',
            'assignees:id,name,username,profile_picture',
            'tags:id,name,color',
        ])
            ->where('workspace_id', $workspace->id)
            ->whereIn('project_id', $accessibleIds)
            ->whereNull('parent_id')
            ->where('is_archived', false)
            ->get();

        $workspaceMembers = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspace->id)
            ->get()
            ->pluck('user')
            ->filter()
            ->values();

        return Inertia::render('Calendar/Index', [
            'tasks' => TaskResource::collection($tasks)->resolve(),
            'projects' => ProjectResource::collection($projects)->resolve(),
            'workspaceMembers' => $workspaceMembers,
            'tags' => $workspace->tags()->orderBy('name')->get(),
        ]);
    }

    private function renderTaskList(Request $request, PermissionService $permissionService, bool $onlyMine): Response
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user) ?? app(WorkspaceService::class)->createWorkspace($user, [
            'name' => "{$user->name}'s Workspace",
        ]);

        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspace->id);

        $projects = Project::with('lists:id,project_id,name')
            ->where('workspace_id', $workspace->id)
            ->whereIn('id', $accessibleIds)
            ->where('is_archived', false)
            ->get();

        $tasksQuery = Task::with([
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

        if ($onlyMine) {
            $tasksQuery->whereHas('assignees', fn ($q) => $q->where('users.id', $user->id));
        }

        $tasks = $tasksQuery->orderBy('position')->get();

        $workspaceMembers = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspace->id)
            ->get()
            ->pluck('user')
            ->filter()
            ->values();

        $savedViews = SavedView::where('workspace_id', $workspace->id)
            ->whereNull('project_id')
            ->where(fn ($q) => $q->where('user_id', $user->id)->orWhere('is_shared', true))
            ->get();

        return Inertia::render('Tasks/Index', [
            'title' => $onlyMine ? 'My Tasks' : 'All Tasks',
            'onlyMine' => $onlyMine,
            'tasks' => TaskResource::collection($tasks)->resolve(),
            'projects' => ProjectResource::collection($projects)->resolve(),
            'workspaceMembers' => $workspaceMembers,
            'tags' => $workspace->tags()->orderBy('name')->get(),
            'savedViews' => $savedViews,
            'initialView' => $request->query('view', 'list'),
            'initialSearch' => (string) $request->query('search', ''),
        ]);
    }
}
