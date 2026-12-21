<?php

namespace App\Notifications;

use App\Models\Task;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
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
        $channels = ['database'];

        if (! empty($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $this->task->loadMissing(['project:id,name', 'list:id,name', 'status:id,name']);

        $projectName = $this->task->project?->name ?? 'CyberWrath Projects';
        $statusName = $this->task->status?->name ?? 'Open';
        $priorityLabel = strtoupper((string) ($this->task->priority ?? 'normal'));

        $subjectPrefix = match ($this->eventType) {
            'assigned' => 'Task Assigned to You',
            'mentioned' => 'You Were Mentioned',
            'commented' => 'New Comment on Task',
            'completed' => 'Task Completed',
            'status_changed' => 'Task Status Updated',
            'priority_changed' => 'Task Priority Updated',
            'due_date_changed' => 'Task Due Date Updated',
            'subtask_added' => 'New Subtask Added',
            'attachment_added' => 'New Attachment Added',
            default => 'Task Activity Update',
        };

        $taskUrl = url("/projects/{$this->task->project_id}");

        $mail = (new MailMessage)
            ->subject("[{$projectName}] {$subjectPrefix}: {$this->task->title}")
            ->greeting("Hello {$notifiable->name},")
            ->line($this->message)
            ->line("Task: {$this->task->title}")
            ->line("Project: {$projectName}".($this->task->list ? " / {$this->task->list->name}" : ''))
            ->line("Status: {$statusName} | Priority: {$priorityLabel}");

        if ($this->task->due_date) {
            $mail->line('Due Date: '.$this->task->due_date->toDateString());
        }

        return $mail
            ->action('Open Project & Task', $taskUrl)
            ->line('You received this email notification because of your task membership or assignment in CyberWrath Projects.');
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
