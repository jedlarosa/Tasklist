<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\PermissionService;

class TaskPolicy
{
    public function __construct(private PermissionService $permissions) {}

    public function view(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'view_tasks');
    }

    public function create(User $user, Project $project): bool
    {
        return $this->permissions->hasProjectPermission($user, $project, 'create_tasks');
    }

    public function update(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'edit_tasks');
    }

    public function delete(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'delete_tasks');
    }

    public function assign(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'assign_tasks');
    }

    public function changeStatus(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'change_task_status');
    }

    public function changePriority(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'change_task_priority');
    }

    public function comment(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'manage_task_comments');
    }

    public function attach(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'manage_task_attachments');
    }

    public function trackTime(User $user, Task $task): bool
    {
        return $this->permissions->hasProjectPermission($user, $task->project, 'edit_tasks')
            || $this->permissions->hasProjectPermission($user, $task->project, 'change_task_status');
    }
}
