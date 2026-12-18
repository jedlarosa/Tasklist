<?php

namespace App\Services;

use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class PermissionService
{
    public const ALL_PERMISSIONS = [
        // Workspace
        'view_workspace',
        'edit_workspace',
        'delete_workspace',
        'manage_workspace_members',
        'manage_workspace_settings',
        'view_workspace_credentials',
        'manage_workspace_credentials',
        // Projects
        'view_projects',
        'create_projects',
        'edit_projects',
        'delete_projects',
        'manage_project_members',
        // Lists
        'view_lists',
        'create_lists',
        'edit_lists',
        'delete_lists',
        // Tasks
        'view_tasks',
        'create_tasks',
        'edit_tasks',
        'delete_tasks',
        'assign_tasks',
        'change_task_status',
        'change_task_priority',
        'manage_task_comments',
        'manage_task_attachments',
        // Reports
        'view_reports',
        'export_reports',
    ];

    public const DEFAULT_ROLE_PERMISSIONS = [
        'Owner' => self::ALL_PERMISSIONS,
        'Admin' => [
            'view_workspace',
            'edit_workspace',
            'manage_workspace_members',
            'manage_workspace_settings',
            'view_workspace_credentials',
            'manage_workspace_credentials',
            'view_projects',
            'create_projects',
            'edit_projects',
            'delete_projects',
            'manage_project_members',
            'view_lists',
            'create_lists',
            'edit_lists',
            'delete_lists',
            'view_tasks',
            'create_tasks',
            'edit_tasks',
            'delete_tasks',
            'assign_tasks',
            'change_task_status',
            'change_task_priority',
            'manage_task_comments',
            'manage_task_attachments',
            'view_reports',
            'export_reports',
        ],
        'Manager' => [
            'view_workspace',
            'view_workspace_credentials',
            'manage_workspace_credentials',
            'view_projects',
            'edit_projects',
            'manage_project_members',
            'view_lists',
            'create_lists',
            'edit_lists',
            'delete_lists',
            'view_tasks',
            'create_tasks',
            'edit_tasks',
            'delete_tasks',
            'assign_tasks',
            'change_task_status',
            'change_task_priority',
            'manage_task_comments',
            'manage_task_attachments',
            'view_reports',
        ],
        'Member' => [
            'view_workspace',
            'view_workspace_credentials',
            'view_projects',
            'view_lists',
            'create_lists',
            'view_tasks',
            'create_tasks',
            'edit_tasks',
            'assign_tasks',
            'change_task_status',
            'change_task_priority',
            'manage_task_comments',
            'manage_task_attachments',
        ],
        'Viewer' => [
            'view_workspace',
            'view_projects',
            'view_lists',
            'view_tasks',
            'view_reports',
        ],
    ];

    public const PROJECT_ROLE_PERMISSIONS = [
        'admin' => [
            'view_projects', 'edit_projects', 'delete_projects', 'manage_project_members',
            'view_lists', 'create_lists', 'edit_lists', 'delete_lists',
            'view_tasks', 'create_tasks', 'edit_tasks', 'delete_tasks', 'assign_tasks',
            'change_task_status', 'change_task_priority', 'manage_task_comments', 'manage_task_attachments',
            'view_reports', 'export_reports',
        ],
        'manager' => [
            'view_projects', 'edit_projects', 'manage_project_members',
            'view_lists', 'create_lists', 'edit_lists', 'delete_lists',
            'view_tasks', 'create_tasks', 'edit_tasks', 'delete_tasks', 'assign_tasks',
            'change_task_status', 'change_task_priority', 'manage_task_comments', 'manage_task_attachments',
            'view_reports',
        ],
        'member' => [
            'view_projects',
            'view_lists', 'create_lists',
            'view_tasks', 'create_tasks', 'edit_tasks', 'assign_tasks',
            'change_task_status', 'change_task_priority', 'manage_task_comments', 'manage_task_attachments',
        ],
        'viewer' => [
            'view_projects',
            'view_lists',
            'view_tasks',
        ],
    ];

    public function ensureGlobalPermissionsExist(): void
    {
        foreach (self::ALL_PERMISSIONS as $permission) {
            Permission::findOrCreate($permission, 'web');
        }
    }

    public function seedWorkspaceRoles(Workspace $workspace): void
    {
        $this->ensureGlobalPermissionsExist();

        $registrar = app(PermissionRegistrar::class);
        $previousTeamId = $registrar->getPermissionsTeamId();
        $registrar->setPermissionsTeamId($workspace->id);

        try {
            foreach (self::DEFAULT_ROLE_PERMISSIONS as $roleName => $permissions) {
                $role = Role::firstOrCreate([
                    'name' => $roleName,
                    'guard_name' => 'web',
                    'workspace_id' => $workspace->id,
                ]);
                $role->syncPermissions($permissions);
            }
        } finally {
            $registrar->setPermissionsTeamId($previousTeamId);
        }
    }

    public function assignWorkspaceRole(User $user, Workspace $workspace, string $roleName): void
    {
        $registrar = app(PermissionRegistrar::class);
        $previousTeamId = $registrar->getPermissionsTeamId();
        $registrar->setPermissionsTeamId($workspace->id);

        try {
            $role = Role::where('workspace_id', $workspace->id)
                ->where('name', $roleName)
                ->where('guard_name', 'web')
                ->first();

            if ($role) {
                $user->syncRoles([$role]);
            }
        } finally {
            $registrar->setPermissionsTeamId($previousTeamId);
        }
    }

    public function isWorkspaceMember(User $user, int $workspaceId): bool
    {
        return WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $user->id)
            ->exists();
    }

    public function hasWorkspacePermission(User $user, Workspace $workspace, string $permission): bool
    {
        $member = WorkspaceMember::where('workspace_id', $workspace->id)
            ->where('user_id', $user->id)
            ->first();

        if (! $member) {
            return false;
        }

        if ($member->role_name === 'Owner' || $workspace->owner_id === $user->id) {
            return true;
        }

        $registrar = app(PermissionRegistrar::class);
        $previousTeamId = $registrar->getPermissionsTeamId();
        $registrar->setPermissionsTeamId($workspace->id);

        try {
            return $user->hasPermissionTo($permission, 'web');
        } catch (\Throwable) {
            return in_array($permission, self::DEFAULT_ROLE_PERMISSIONS[$member->role_name] ?? [], true);
        } finally {
            $registrar->setPermissionsTeamId($previousTeamId);
        }
    }

    public function hasProjectPermission(User $user, Project $project, string $permission): bool
    {
        $workspaceMember = WorkspaceMember::where('workspace_id', $project->workspace_id)
            ->where('user_id', $user->id)
            ->first();

        if (! $workspaceMember) {
            return false;
        }

        if ($workspaceMember->role_name === 'Owner' || $workspaceMember->role_name === 'Admin' || $project->owner_id === $user->id) {
            return true;
        }

        $projectMember = ProjectMember::where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first();

        if (! $projectMember) {
            return false;
        }

        $overrides = $projectMember->permission_overrides ?? [];
        if (in_array($permission, $overrides['deny'] ?? [], true)) {
            return false;
        }
        if (in_array($permission, $overrides['allow'] ?? [], true)) {
            return true;
        }

        $rolePermissions = self::PROJECT_ROLE_PERMISSIONS[$projectMember->role] ?? [];

        return in_array($permission, $rolePermissions, true);
    }

    public function accessibleProjectIds(User $user, int $workspaceId): array
    {
        $workspaceMember = WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $user->id)
            ->first();

        if (! $workspaceMember) {
            return [];
        }

        if (in_array($workspaceMember->role_name, ['Owner', 'Admin'], true)) {
            return Project::where('workspace_id', $workspaceId)->pluck('id')->all();
        }

        return Project::where('workspace_id', $workspaceId)
            ->where(function ($query) use ($user) {
                $query->where('owner_id', $user->id)
                    ->orWhereHas('projectMembers', fn ($q) => $q->where('user_id', $user->id));
            })
            ->pluck('id')
            ->all();
    }
}
