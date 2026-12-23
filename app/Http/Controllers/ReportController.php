<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProjectResource;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskTimeEntry;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;
use App\Support\WorkspaceContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): Response
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        abort_unless($permissionService->hasWorkspacePermission($user, $workspace, 'view_reports'), 403);

        $data = $this->buildReportData($request, $user, $workspace->id, $permissionService);

        return Inertia::render('Reports/Index', $data);
    }

    public function apiIndex(Request $request, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        abort_unless($permissionService->hasWorkspacePermission($user, $workspace, 'view_reports'), 403);

        return response()->json([
            'data' => $this->buildReportData($request, $user, $workspace->id, $permissionService),
        ]);
    }

    public function export(Request $request, PermissionService $permissionService): StreamedResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        abort_unless($permissionService->hasWorkspacePermission($user, $workspace, 'export_reports'), 403);

        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspace->id);
        $projectId = $request->integer('project_id') ?: null;
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $tasks = Task::with(['project:id,name', 'list:id,name', 'status:id,name', 'assignees:id,name', 'tags:id,name'])
            ->withSum('timeEntries as tracked_seconds', 'duration_seconds')
            ->where('workspace_id', $workspace->id)
            ->whereIn('project_id', $accessibleIds)
            ->whereNull('parent_id')
            ->when($projectId, fn ($q) => $q->where('project_id', $projectId))
            ->when($dateFrom, fn ($q) => $q->whereDate('created_at', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('created_at', '<=', $dateTo))
            ->orderBy('project_id')
            ->orderBy('id')
            ->get();

        $filename = 'cyberwrath-report-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($tasks) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Task ID',
                'Title',
                'Project',
                'List',
                'Status',
                'Priority',
                'Assignees',
                'Tags',
                'Due Date',
                'Estimated Minutes',
                'Tracked Hours',
                'Created Date',
                'Completed Date',
            ]);

            foreach ($tasks as $task) {
                $trackedHours = round(((int) ($task->tracked_seconds ?? 0)) / 3600, 2);

                fputcsv($out, [
                    $task->id,
                    $this->safeCsvCell($task->title),
                    $this->safeCsvCell($task->project?->name ?? ''),
                    $this->safeCsvCell($task->list?->name ?? ''),
                    $this->safeCsvCell($task->status?->name ?? ''),
                    $this->safeCsvCell($task->priority ?? 'normal'),
                    $this->safeCsvCell($task->assignees->pluck('name')->implode('; ')),
                    $this->safeCsvCell($task->tags->pluck('name')->implode('; ')),
                    $task->due_date?->toDateString() ?? '',
                    $task->estimated_minutes ?? 0,
                    $trackedHours,
                    $task->created_at?->toDateString() ?? '',
                    $task->completed_at?->toDateString() ?? '',
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function buildReportData(Request $request, $user, int $workspaceId, PermissionService $permissionService): array
    {
        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspaceId);
        $projectId = $request->integer('project_id') ?: null;
        $dateFrom = $request->query('date_from') ?: null;
        $dateTo = $request->query('date_to') ?: null;

        $baseQuery = Task::where('tasks.workspace_id', $workspaceId)
            ->whereIn('tasks.project_id', $accessibleIds)
            ->whereNull('tasks.parent_id')
            ->where('tasks.is_archived', false)
            ->when($projectId, fn ($q) => $q->where('tasks.project_id', $projectId))
            ->when($dateFrom, fn ($q) => $q->whereDate('tasks.created_at', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('tasks.created_at', '<=', $dateTo));

        $totalTasks = (clone $baseQuery)->count();
        $completedTasks = (clone $baseQuery)->whereNotNull('tasks.completed_at')->count();
        $overdueTasks = (clone $baseQuery)->whereNull('tasks.completed_at')->whereDate('tasks.due_date', '<', today())->count();
        $estimatedMinutes = (int) (clone $baseQuery)->sum('tasks.estimated_minutes');

        $timeQuery = TaskTimeEntry::where('workspace_id', $workspaceId)
            ->whereIn('project_id', $accessibleIds)
            ->when($projectId, fn ($q) => $q->where('project_id', $projectId))
            ->when($dateFrom, fn ($q) => $q->whereDate('started_at', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('started_at', '<=', $dateTo));

        $trackedSeconds = (int) (clone $timeQuery)->sum('duration_seconds');

        $byStatus = (clone $baseQuery)
            ->leftJoin('task_statuses', 'tasks.status_id', '=', 'task_statuses.id')
            ->selectRaw("COALESCE(task_statuses.name, 'No Status') as name, COALESCE(task_statuses.color, '#64748b') as color, COUNT(tasks.id) as count")
            ->groupBy('task_statuses.name', 'task_statuses.color')
            ->get();

        $byPriority = (clone $baseQuery)
            ->selectRaw('priority, COUNT(id) as count')
            ->groupBy('priority')
            ->pluck('count', 'priority');

        $projects = Project::where('workspace_id', $workspaceId)
            ->whereIn('id', $accessibleIds)
            ->where('is_archived', false)
            ->withCount([
                'tasks as tasks_count' => fn ($q) => $q->whereNull('parent_id')->where('is_archived', false),
                'tasks as completed_tasks_count' => fn ($q) => $q->whereNull('parent_id')->where('is_archived', false)->whereNotNull('completed_at'),
            ])
            ->get();

        $projectSeconds = TaskTimeEntry::where('workspace_id', $workspaceId)
            ->whereIn('project_id', $accessibleIds)
            ->when($dateFrom, fn ($q) => $q->whereDate('started_at', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('started_at', '<=', $dateTo))
            ->selectRaw('project_id, SUM(duration_seconds) as seconds')
            ->groupBy('project_id')
            ->pluck('seconds', 'project_id');

        $projectEstimated = Task::where('workspace_id', $workspaceId)
            ->whereIn('project_id', $accessibleIds)
            ->whereNull('parent_id')
            ->where('is_archived', false)
            ->selectRaw('project_id, SUM(COALESCE(estimated_minutes, 0)) as mins')
            ->groupBy('project_id')
            ->pluck('mins', 'project_id');

        $projectBreakdown = $projects->map(function (Project $p) use ($projectSeconds, $projectEstimated) {
            $total = (int) $p->tasks_count;
            $done = (int) $p->completed_tasks_count;

            return [
                'id' => $p->id,
                'name' => $p->name,
                'color' => $p->color,
                'total_tasks' => $total,
                'completed_tasks' => $done,
                'progress' => $total > 0 ? (int) round(($done / $total) * 100) : 0,
                'estimated_minutes' => (int) ($projectEstimated[$p->id] ?? 0),
                'tracked_seconds' => (int) ($projectSeconds[$p->id] ?? 0),
            ];
        })->values();

        $memberTimeByUser = TaskTimeEntry::where('workspace_id', $workspaceId)
            ->whereIn('project_id', $accessibleIds)
            ->when($projectId, fn ($q) => $q->where('project_id', $projectId))
            ->when($dateFrom, fn ($q) => $q->whereDate('started_at', '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate('started_at', '<=', $dateTo))
            ->selectRaw('user_id, SUM(duration_seconds) as seconds')
            ->groupBy('user_id')
            ->pluck('seconds', 'user_id');

        $assigneeCounts = DB::table('task_assignees')
            ->join('tasks', 'tasks.id', '=', 'task_assignees.task_id')
            ->where('tasks.workspace_id', $workspaceId)
            ->whereIn('tasks.project_id', $accessibleIds)
            ->whereNull('tasks.parent_id')
            ->where('tasks.is_archived', false)
            ->when($projectId, fn ($q) => $q->where('tasks.project_id', $projectId))
            ->selectRaw(
                'task_assignees.user_id,
                COUNT(tasks.id) as assigned_total,
                SUM(CASE WHEN tasks.completed_at IS NOT NULL THEN 1 ELSE 0 END) as completed_total,
                SUM(CASE WHEN tasks.completed_at IS NULL AND tasks.due_date IS NOT NULL AND DATE(tasks.due_date) < ? THEN 1 ELSE 0 END) as overdue_total',
                [today()->toDateString()]
            )
            ->groupBy('task_assignees.user_id')
            ->get()
            ->keyBy('user_id');

        $memberBreakdown = WorkspaceMember::with('user:id,name,username,profile_picture')
            ->where('workspace_id', $workspaceId)
            ->get()
            ->map(function ($m) use ($memberTimeByUser, $assigneeCounts) {
                $u = $m->user;
                if (! $u) {
                    return null;
                }
                $counts = $assigneeCounts->get($u->id);

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'username' => $u->username,
                    'profile_picture' => $u->profile_picture,
                    'role_name' => $m->role_name,
                    'assigned_tasks' => (int) ($counts->assigned_total ?? 0),
                    'completed_tasks' => (int) ($counts->completed_total ?? 0),
                    'overdue_tasks' => (int) ($counts->overdue_total ?? 0),
                    'tracked_seconds' => (int) ($memberTimeByUser[$u->id] ?? 0),
                ];
            })
            ->filter()
            ->values();

        return [
            'summary' => [
                'total_tasks' => $totalTasks,
                'completed_tasks' => $completedTasks,
                'overdue_tasks' => $overdueTasks,
                'completion_rate' => $totalTasks > 0 ? (int) round(($completedTasks / $totalTasks) * 100) : 0,
                'estimated_minutes' => $estimatedMinutes,
                'tracked_seconds' => $trackedSeconds,
            ],
            'byStatus' => $byStatus,
            'byPriority' => $byPriority,
            'projectBreakdown' => $projectBreakdown,
            'memberBreakdown' => $memberBreakdown,
            'projects' => ProjectResource::collection($projects)->resolve(),
            'filters' => [
                'project_id' => $projectId ? (string) $projectId : '',
                'date_from' => $dateFrom ?? '',
                'date_to' => $dateTo ?? '',
            ],
            'canExport' => $permissionService->hasWorkspacePermission($user, Workspace::find($workspaceId), 'export_reports'),
        ];
    }

    private function safeCsvCell(?string $value): string
    {
        $text = (string) ($value ?? '');
        if ($text !== '' && in_array($text[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$text;
        }

        return $text;
    }
}
