<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;
use App\Models\Workspace;
use App\Services\PermissionService;

class ProjectPolicy
{
    public function __construct(private PermissionService $permissions) {}

    public function viewAny(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'view_projects');
    }

    public function create(User $user, Workspace $workspace): bool
    {
        return $this->permissions->hasWorkspacePermission($user, $workspace, 'create_projects');
    }

    public function view(User $user, Project $project): bool
    {
        return $this->permissions->hasProjectPermission($user, $project, 'view_projects');
    }

    public function update(User $user, Project $project): bool
    {
        return $this->permissions->hasProjectPermission($user, $project, 'edit_projects');
    }

    public function delete(User $user, Project $project): bool
    {
        return $this->permissions->hasProjectPermission($user, $project, 'delete_projects');
    }

    public function manageMembers(User $user, Project $project): bool
    {
        return $this->permissions->hasProjectPermission($user, $project, 'manage_project_members');
    }
}
