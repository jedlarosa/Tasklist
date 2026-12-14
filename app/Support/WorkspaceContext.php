<?php

namespace App\Support;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;

class WorkspaceContext
{
    public static function resolve(User $user): ?Workspace
    {
        if ($user->current_workspace_id) {
            $workspace = Workspace::find($user->current_workspace_id);
            if ($workspace && WorkspaceMember::where('workspace_id', $workspace->id)->where('user_id', $user->id)->exists()) {
                return $workspace;
            }
        }

        $firstMember = WorkspaceMember::where('user_id', $user->id)->first();
        if (! $firstMember) {
            return null;
        }

        $workspace = Workspace::find($firstMember->workspace_id);
        if ($workspace) {
            $user->forceFill(['current_workspace_id' => $workspace->id])->saveQuietly();
        }

        return $workspace;
    }

    public static function permissionsFor(User $user, Workspace $workspace): array
    {
        $service = app(PermissionService::class);
        $allowed = [];
        foreach (PermissionService::ALL_PERMISSIONS as $perm) {
            if ($service->hasWorkspacePermission($user, $workspace, $perm)) {
                $allowed[] = $perm;
            }
        }

        return $allowed;
    }
}
