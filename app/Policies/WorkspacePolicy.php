<?php

namespace App\Policies;

use App\Models\User;
use App\Models\Workspace;
use App\Services\PermissionService;

class WorkspacePolicy
{
    public function __construct(private PermissionService $permissions) {}

    public function view(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'view_workspace');
    }

    public function update(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'edit_workspace');
    }

    public function delete(User $user, Workspace $workspace): bool
    {
        return $workspace->owner_id === $user->id
            || $this->permissions->hasWorkspacePermission($user, $workspace, 'delete_workspace');
    }

    public function manageMembers(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'manage_workspace_members');
    }

    public function manageSettings(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'manage_workspace_settings');
    }

    public function viewCredentials(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'view_workspace_credentials');
    }

    public function manageCredentials(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'manage_workspace_credentials');
    }
}
