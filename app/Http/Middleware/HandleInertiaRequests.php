<?php

namespace App\Http\Middleware;

use App\Models\WorkspaceMember;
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
                ->select('workspaces.id', 'workspaces.name', 'workspaces.slug')
                ->get()
                ->map(fn ($ws) => [
                    'id' => $ws->id,
                    'name' => $ws->name,
                    'slug' => $ws->slug,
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
                ] : null,
            ],
            'workspace' => [
                'current' => $currentWorkspace ? [
                    'id' => $currentWorkspace->id,
                    'name' => $currentWorkspace->name,
                    'slug' => $currentWorkspace->slug,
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
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ]);
    }
}
