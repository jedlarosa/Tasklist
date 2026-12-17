<?php

namespace App\Http\Middleware;

use App\Models\Project;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;
use App\Support\WorkspaceContext;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();
        $currentWorkspace = null;
        $workspaces = [];
        $permissions = [];
        $roleName = null;
        $unreadNotifications = 0;

        if ($user) {
            $currentWorkspace = WorkspaceContext::resolve($user);
            if ($currentWorkspace) {
                $currentWorkspace->load('statuses');
                $member = WorkspaceMember::where('workspace_id', $currentWorkspace->id)
                    ->where('user_id', $user->id)
                    ->first();
                $roleName = $member?->role_name;
                $permissions = WorkspaceContext::permissionsFor($user, $currentWorkspace);
            }

            $workspaces = $user->workspaces()
                ->select('workspaces.id', 'workspaces.name', 'workspaces.slug', 'workspaces.status')
                ->get()
                ->map(fn ($ws) => [
                    'id' => $ws->id,
                    'name' => $ws->name,
                    'slug' => $ws->slug,
                    'status' => $ws->status ?? 'active',
                    'role_name' => $ws->pivot->role_name,
                ]);

            $unreadNotifications = $user->unreadNotifications()->count();
        }

        return array_merge(parent::share($request), [
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'email' => $user->email,
                    'role' => $user->role,
                    'email_verified_at' => $user->email_verified_at?->toISOString(),
                    'profile_picture' => $user->profile_picture,
                    'current_workspace_id' => $user->current_workspace_id,
                    'is_admin' => $user->role === 'admin',
                ] : null,
            ],
            'workspace' => [
                'current' => $currentWorkspace ? [
                    'id' => $currentWorkspace->id,
                    'name' => $currentWorkspace->name,
                    'slug' => $currentWorkspace->slug,
                    'status' => $currentWorkspace->status ?? 'active',
                    'description' => $currentWorkspace->description,
                    'owner_id' => $currentWorkspace->owner_id,
                    'role_name' => $roleName,
                    'statuses' => $currentWorkspace->statuses,
                ] : null,
                'list' => $workspaces,
                'permissions' => $permissions,
            ],
            'notifications' => [
                'unread_count' => $unreadNotifications,
            ],
            'sidebar' => fn () => $this->sidebarProjects($user, $currentWorkspace?->id),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ]);
    }

    /**
     * Load accessible projects and nested lists for the ClickUp-style sidebar hierarchy.
     *
     * @return array{projects: array<int, array<string, mixed>>}
     */
    private function sidebarProjects($user, ?int $workspaceId): array
    {
        if (! $user || ! $workspaceId) {
            return ['projects' => []];
        }

        $accessibleIds = app(PermissionService::class)->accessibleProjectIds($user, $workspaceId);

        $projects = Project::query()
            ->where('workspace_id', $workspaceId)
            ->whereIn('id', $accessibleIds)
            ->where('is_archived', false)
            ->with([
                'lists' => fn ($q) => $q->where('is_archived', false)
                    ->withCount([
                        'tasks as open_tasks_count' => fn ($t) => $t->whereNull('parent_id')->where('is_archived', false)->whereNull('completed_at'),
                    ])
                    ->orderBy('position'),
            ])
            ->withCount([
                'tasks as open_tasks_count' => fn ($t) => $t->whereNull('parent_id')->where('is_archived', false)->whereNull('completed_at'),
            ])
            ->orderBy('name')
            ->get(['id', 'name', 'color', 'icon', 'status'])
            ->map(fn ($project) => [
                'id' => $project->id,
                'name' => $project->name,
                'color' => $project->color,
                'icon' => $project->icon,
                'status' => $project->status,
                'open_tasks_count' => $project->open_tasks_count,
                'lists' => $project->lists->map(fn ($list) => [
                    'id' => $list->id,
                    'name' => $list->name,
                    'color' => $list->color,
                    'open_tasks_count' => $list->open_tasks_count,
                ])->values()->all(),
            ])
            ->values()
            ->all();

        return ['projects' => $projects];
    }
}
