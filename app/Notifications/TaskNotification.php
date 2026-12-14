<?php

namespace App\Notifications;

use App\Models\Task;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class TaskNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $eventType,
        public Task $task,
        public User $actor,
        public string $message,
        public array $extra = [],
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'event_type' => $this->eventType,
            'message' => $this->message,
            'task_id' => $this->task->id,
            'task_title' => $this->task->title,
            'project_id' => $this->task->project_id,
            'workspace_id' => $this->task->workspace_id,
            'actor_id' => $this->actor->id,
            'actor_name' => $this->actor->name,
            ...$this->extra,
        ];
    }
}
