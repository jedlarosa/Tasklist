<?php

namespace App\Notifications;

use Illuminate\Contracts\Queue\ShouldQueue;

class QueuedTaskNotification extends TaskNotification implements ShouldQueue
{
    public function via(object $notifiable): array
    {
        return ! empty($notifiable->email) ? ['mail'] : [];
    }
}
