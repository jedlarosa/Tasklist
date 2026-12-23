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
    /** @var array<string, mixed> */
    private array $requestMemo = [];

    private ?int $memoRequestObjectId = null;

    private function getMemo(string $key, callable $resolver): mixed
    {
        $req = request();
        $reqId = is_object($req) ? spl_object_id($req) : 0;

        if ($this->memoRequestObjectId !== $reqId) {
            $this->requestMemo = [];
            $this->memoRequestObjectId = $reqId;
        }

        if (! array_key_exists($key, $this->requestMemo)) {
            $this->requestMemo[$key] = $resolver();
        }

        return $this->requestMemo[$key];
    }

    public function flushMemo(): void
    {
        $this->requestMemo = [];
        $this->memoRequestObjectId = null;
    }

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
        return $this->workspaceMemberFor($user, $workspaceId) !== null;
    }

    public function isValidWorkspaceRole(Workspace $workspace, string $roleName): bool
    {
        if (array_key_exists($roleName, self::DEFAULT_ROLE_PERMISSIONS)) {
            return true;
        }

        return Role::where('workspace_id', $workspace->id)
            ->where('guard_name', 'web')
            ->where('name', $roleName)
            ->exists();
    }

    public function workspacePermissionsFor(User $user, Workspace $workspace): array
    {
        return $this->getMemo("ws_perms:{$user->id}:{$workspace->id}", function () use ($user, $workspace) {
            $member = $this->workspaceMemberFor($user, $workspace->id);
            if (! $member) {
                return [];
            }

            if ($member->role_name === 'Owner' || $workspace->owner_id === $user->id) {
                return self::ALL_PERMISSIONS;
            }

            $registrar = app(PermissionRegistrar::class);
            $previousTeamId = $registrar->getPermissionsTeamId();
            $registrar->setPermissionsTeamId($workspace->id);

            try {
                $user->unsetRelation('roles')->unsetRelation('permissions');
                $perms = $user->getAllPermissions()->pluck('name')->all();

                return array_values(array_intersect(self::ALL_PERMISSIONS, $perms));
            } catch (\Throwable) {
                return self::DEFAULT_ROLE_PERMISSIONS[$member->role_name] ?? [];
            } finally {
                $registrar->setPermissionsTeamId($previousTeamId);
            }
        });
    }

    private function workspaceMemberFor(User $user, int $workspaceId): ?WorkspaceMember
    {
        return $this->getMemo("ws_member:{$user->id}:{$workspaceId}", fn () => WorkspaceMember::where('workspace_id', $workspaceId)
            ->where('user_id', $user->id)
            ->first());
    }

    private function projectMemberFor(Project $project, User $user): ?ProjectMember
    {
        return $this->getMemo("proj_member:{$project->id}:{$user->id}", fn () => ProjectMember::where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->first());
    }

    public function hasWorkspacePermission(User $user, Workspace $workspace, string $permission): bool
    {
        return in_array($permission, $this->workspacePermissionsFor($user, $workspace), true);
    }

    public function hasProjectPermission(User $user, Project $project, string $permission): bool
    {
        $workspaceMember = $this->workspaceMemberFor($user, (int) $project->workspace_id);

        if (! $workspaceMember) {
            return false;
        }

        if ($workspaceMember->role_name === 'Owner' || $workspaceMember->role_name === 'Admin' || (int) $project->owner_id === (int) $user->id) {
            return true;
        }

        $projectMember = $this->projectMemberFor($project, $user);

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
        return $this->getMemo("accessible_projects:{$user->id}:{$workspaceId}", function () use ($user, $workspaceId) {
            $workspaceMember = $this->workspaceMemberFor($user, $workspaceId);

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
        });
    }
}
