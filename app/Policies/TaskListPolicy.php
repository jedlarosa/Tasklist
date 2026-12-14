<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\TaskList;
use App\Models\User;
use App\Services\PermissionService;

class TaskListPolicy
{
    public function __construct(private PermissionService $permissions) {}

    public function create(User $user, Project $project): bool
    {
        return $this->permissions->hasProjectPermission($user, $project, 'create_lists');
    }

    public function update(User $user, TaskList $list): bool
    {
        return $this->permissions->hasProjectPermission($user, $list->project, 'edit_lists');
    }

    public function delete(User $user, TaskList $list): bool
    {
        return $this->permissions->hasProjectPermission($user, $list->project, 'delete_lists');
    }
}
