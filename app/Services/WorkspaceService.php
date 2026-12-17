<?php

namespace App\Services;

use App\Models\TaskStatus;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkspaceService
{
    public const DEFAULT_STATUSES = [
        ['name' => 'To Do', 'slug' => 'to-do', 'color' => '#64748b', 'position' => 0, 'is_default' => true, 'is_completed' => false],
        ['name' => 'In Progress', 'slug' => 'in-progress', 'color' => '#465fff', 'position' => 1, 'is_default' => false, 'is_completed' => false],
        ['name' => 'In Review', 'slug' => 'in-review', 'color' => '#f59e0b', 'position' => 2, 'is_default' => false, 'is_completed' => false],
        ['name' => 'Blocked', 'slug' => 'blocked', 'color' => '#ef4444', 'position' => 3, 'is_default' => false, 'is_completed' => false],
        ['name' => 'Done', 'slug' => 'done', 'color' => '#10b981', 'position' => 4, 'is_default' => false, 'is_completed' => true],
    ];

    public function __construct(private PermissionService $permissionService) {}

    public function createWorkspace(User $owner, array $data): Workspace
    {
        return DB::transaction(function () use ($owner, $data) {
            $baseSlug = Str::slug($data['name']) ?: 'workspace';
            $slug = $baseSlug;
            $counter = 1;
            while (Workspace::where('slug', $slug)->exists()) {
                $slug = $baseSlug.'-'.$counter++;
            }

            $workspace = Workspace::create([
                'name' => $data['name'],
                'slug' => $slug,
                'status' => $data['status'] ?? 'active',
                'description' => $data['description'] ?? null,
                'owner_id' => $owner->id,
                'settings' => $data['settings'] ?? [
                    'allow_member_invites' => false,
                    'default_view' => 'list',
                ],
            ]);

            WorkspaceMember::create([
                'workspace_id' => $workspace->id,
                'user_id' => $owner->id,
                'role_name' => 'Owner',
                'joined_at' => now(),
            ]);

            $this->permissionService->seedWorkspaceRoles($workspace);
            $this->permissionService->assignWorkspaceRole($owner, $workspace, 'Owner');

            foreach (self::DEFAULT_STATUSES as $status) {
                TaskStatus::create([
                    'workspace_id' => $workspace->id,
                    ...$status,
                ]);
            }

            if (! $owner->current_workspace_id) {
                $owner->update(['current_workspace_id' => $workspace->id]);
            }

            return $workspace;
        });
    }

    public function addMember(Workspace $workspace, User $user, string $roleName = 'Member'): WorkspaceMember
    {
        $member = WorkspaceMember::updateOrCreate(
            ['workspace_id' => $workspace->id, 'user_id' => $user->id],
            ['role_name' => $roleName, 'joined_at' => now()]
        );

        $this->permissionService->assignWorkspaceRole($user, $workspace, $roleName);

        if (! $user->current_workspace_id) {
            $user->update(['current_workspace_id' => $workspace->id]);
        }

        return $member;
    }
}
