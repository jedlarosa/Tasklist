<?php

namespace App\Services;

use App\Models\Task;
use App\Models\TaskActivity;
use App\Models\User;

class ActivityLogger
{
    public function log(
        int $workspaceId,
        ?int $projectId,
        ?int $taskId,
        ?User $user,
        string $action,
        string $description,
        array $properties = []
    ): TaskActivity {
        return TaskActivity::create([
            'workspace_id' => $workspaceId,
            'project_id' => $projectId,
            'task_id' => $taskId,
            'user_id' => $user?->id,
            'action' => $action,
            'description' => $description,
            'properties' => $properties,
        ]);
    }

    public function logTask(Task $task, ?User $user, string $action, string $description, array $properties = []): TaskActivity
    {
        return $this->log(
            $task->workspace_id,
            $task->project_id,
            $task->id,
            $user,
            $action,
            $description,
            $properties
        );
    }
}
