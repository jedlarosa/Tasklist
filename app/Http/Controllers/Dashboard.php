<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProjectResource;
use App\Http\Resources\TaskResource;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskActivity;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;
use App\Services\WorkspaceService;
use App\Support\WorkspaceContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class Dashboard extends Controller
{
    public function index(Request $request, PermissionService $permissionService, WorkspaceService $workspaceService): Response
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);

        if (! $workspace) {
            $workspace = $workspaceService->createWorkspace($user, [
                'name' => "{$user->name}'s Workspace",
            ]);
        }

        return Inertia::render('Dashboard', $this->buildDashboardData($user, $workspace->id, $permissionService));
    }

    public function apiIndex(Request $request, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        if (! $workspace) {
            return response()->json(['data' => []]);
        }

        return response()->json(['data' => $this->buildDashboardData($user, $workspace->id, $permissionService)]);
    }

    private function buildDashboardData($user, int $workspaceId, PermissionService $permissionService): array
    {
        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspaceId);

        $baseQuery = Task::where('workspace_id', $workspaceId)
            ->whereIn('project_id', $accessibleIds)
            ->whereNull('parent_id')
            ->where('is_archived', false);

        $totalTasks = (clone $baseQuery)->count();
        $completedTasks = (clone $baseQuery)->whereNotNull('completed_at')->count();
        $overdueTasks = (clone $baseQuery)->whereNull('completed_at')->whereDate('due_date', '<', today())->count();
        $dueTodayTasks = (clone $baseQuery)->whereNull('completed_at')->whereDate('due_date', today())->count();
        $upcomingTasksCount = (clone $baseQuery)->whereNull('completed_at')->whereDate('due_date', '>', today())->count();
        $inProgressTasks = (clone $baseQuery)
            ->whereNull('completed_at')
            ->whereHas('status', fn ($q) => $q->where('slug', 'in-progress'))
            ->count();

        $completionRate = $totalTasks > 0 ? (int) round(($completedTasks / $totalTasks) * 100) : 0;

        $tasksByStatus = Task::query()
            ->join('task_statuses', 'tasks.status_id', '=', 'task_statuses.id')
            ->where('tasks.workspace_id', $workspaceId)
            ->whereIn('tasks.project_id', $accessibleIds)
            ->whereNull('tasks.parent_id')
            ->where('tasks.is_archived', false)
            ->selectRaw('task_statuses.name, task_statuses.color, COUNT(tasks.id) as count')
            ->groupBy('task_statuses.id', 'task_statuses.name', 'task_statuses.color', 'task_statuses.position')
            ->orderBy('task_statuses.position')
            ->get();

        $tasksByPriority = (clone $baseQuery)
            ->selectRaw('priority, COUNT(id) as count')
            ->groupBy('priority')
            ->pluck('count', 'priority');

        $upcomingDeadlines = (clone $baseQuery)
            ->with(['status', 'project:id,workspace_id,owner_id,name,color', 'assignees:id,name,username,profile_picture'])
            ->whereNull('completed_at')
            ->whereNotNull('due_date')
            ->orderBy('due_date')
            ->limit(6)
            ->get();

        $recentlyUpdated = (clone $baseQuery)
            ->with(['status', 'project:id,workspace_id,owner_id,name,color', 'assignees:id,name,username,profile_picture'])
            ->latest('updated_at')
            ->limit(6)
            ->get();

        $myAssignedTasks = (clone $baseQuery)
            ->with(['status', 'project:id,workspace_id,owner_id,name,color', 'list:id,name'])
            ->whereHas('assignees', fn ($q) => $q->where('users.id', $user->id))
            ->whereNull('completed_at')
            ->orderBy('due_date')
            ->limit(8)
            ->get();

        $projects = Project::where('workspace_id', $workspaceId)
            ->whereIn('id', $accessibleIds)
            ->where('is_archived', false)
            ->with('lists:id,project_id,name')
            ->withCount([
                'tasks as tasks_count' => fn ($q) => $q->whereNull('parent_id'),
                'tasks as completed_tasks_count' => fn ($q) => $q->whereNull('parent_id')->whereNotNull('completed_at'),
            ])
            ->limit(8)
            ->get();

        $workspaceMembers = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspaceId)
            ->get()
            ->map(function ($member) use ($workspaceId, $accessibleIds) {
                $u = $member->user;
                if (! $u) {
                    return null;
                }

                $openCount = Task::where('workspace_id', $workspaceId)
                    ->whereIn('project_id', $accessibleIds)
                    ->whereNull('parent_id')
                    ->where('is_archived', false)
                    ->whereNull('completed_at')
                    ->whereHas('assignees', fn ($q) => $q->where('users.id', $u->id))
                    ->count();

                $overdueCount = Task::where('workspace_id', $workspaceId)
                    ->whereIn('project_id', $accessibleIds)
                    ->whereNull('parent_id')
                    ->where('is_archived', false)
                    ->whereNull('completed_at')
                    ->whereDate('due_date', '<', today())
                    ->whereHas('assignees', fn ($q) => $q->where('users.id', $u->id))
                    ->count();

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'username' => $u->username,
                    'email' => $u->email,
                    'profile_picture' => $u->profile_picture,
                    'role_name' => $member->role_name,
                    'open_tasks' => $openCount,
                    'overdue_tasks' => $overdueCount,
                ];
            })
            ->filter()
            ->values();

        $workspace = Workspace::find($workspaceId);
        $tags = $workspace ? $workspace->tags()->orderBy('name')->get() : collect();

        $recentActivity = TaskActivity::with(['user:id,name,username,profile_picture', 'task:id,title,project_id', 'project:id,name'])
            ->where('workspace_id', $workspaceId)
            ->where(fn ($q) => $q->whereNull('project_id')->orWhereIn('project_id', $accessibleIds))
            ->latest()
            ->limit(12)
            ->get();

        $recentNotifications = $user->notifications()->latest()->limit(10)->get();
        $unreadNotificationsCount = $user->unreadNotifications()->count();

        return [
            'stats' => [
                'total' => $totalTasks,
                'completed' => $completedTasks,
                'in_progress' => $inProgressTasks,
                'overdue' => $overdueTasks,
                'due_today' => $dueTodayTasks,
                'upcoming' => $upcomingTasksCount,
                'completion_rate' => $completionRate,
            ],
            'tasksByStatus' => $tasksByStatus,
            'tasksByPriority' => $tasksByPriority,
            'upcomingDeadlines' => TaskResource::collection($upcomingDeadlines)->resolve(),
            'recentlyUpdated' => TaskResource::collection($recentlyUpdated)->resolve(),
            'myAssignedTasks' => TaskResource::collection($myAssignedTasks)->resolve(),
            'projects' => ProjectResource::collection($projects)->resolve(),
            'workspaceMembers' => $workspaceMembers,
            'tags' => $tags,
            'recentActivity' => $recentActivity,
            'recentNotifications' => $recentNotifications,
            'unreadNotificationsCount' => $unreadNotificationsCount,
        ];
    }
}
