<?php

namespace App\Services;

use App\Models\Task;
use App\Models\User;
use App\Models\WorkspaceMember;
use App\Notifications\QueuedTaskNotification;
use App\Notifications\TaskNotification;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Testing\Fakes\NotificationFake;

class TaskNotifier
{
    /**
     * Send both database and email notification safely so a transient SMTP failure
     * logs a warning without rolling back database notifications or task changes.
     *
     * @param  iterable<int, User>  $recipients
     */
    public function sendToUsers(
        iterable $recipients,
        Task $task,
        User $actor,
        string $eventType,
        string $message,
        array $extra = [],
        bool $excludeActor = true
    ): void {
        $unique = collect($recipients)
            ->filter(fn ($u) => $u instanceof User)
            ->unique('id');

        if ($excludeActor) {
            $unique = $unique->reject(fn (User $u) => (int) $u->id === (int) $actor->id);
        }

        if ($unique->isEmpty()) {
            return;
        }

        $recipientIds = $unique->pluck('id')->all();
        $workspaceMemberIds = WorkspaceMember::where('workspace_id', $task->workspace_id)
            ->whereIn('user_id', $recipientIds)
            ->pluck('user_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $assignedUserIds = $task->assignees()
            ->whereIn('users.id', $recipientIds)
            ->pluck('users.id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $authorized = $unique->filter(function (User $u) use ($task, $workspaceMemberIds, $assignedUserIds) {
            if (Gate::forUser($u)->allows('view', $task)) {
                return true;
            }

            // Explicit task assignees who belong to the workspace must always be notified of assignments & updates.
            return in_array((int) $u->id, $workspaceMemberIds, true)
                && in_array((int) $u->id, $assignedUserIds, true);
        });

        $useQueuedMail = (bool) config('services.notifications.queue_mail', false)
            && ! (app(ChannelManager::class) instanceof NotificationFake);

        foreach ($authorized as $recipient) {
            try {
                if ($useQueuedMail) {
                    $recipient->notifyNow(new TaskNotification($eventType, $task, $actor, $message, $extra), ['database']);
                    if (! empty($recipient->email)) {
                        $recipient->notify(new QueuedTaskNotification($eventType, $task, $actor, $message, $extra));
                    }
                } else {
                    $recipient->notify(new TaskNotification($eventType, $task, $actor, $message, $extra));
                }
            } catch (\Throwable $e) {
                Log::warning('Task email notification delivery failed', [
                    'recipient_id' => $recipient->id,
                    'recipient_email' => $recipient->email,
                    'task_id' => $task->id,
                    'event_type' => $eventType,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }

    /**
     * Notify task assignees, creator, and project owner (excluding actor) of task updates/activity.
     *
     * @param  array<int, int>  $alreadyNotifiedUserIds
     */
    public function notifyStakeholders(
        Task $task,
        User $actor,
        string $eventType,
        string $message,
        array $extra = [],
        array $alreadyNotifiedUserIds = []
    ): void {
        $task->loadMissing(['assignees', 'creator', 'project.owner']);

        /** @var Collection<int, User> $recipients */
        $recipients = collect($task->assignees);
        if ($task->creator) {
            $recipients->push($task->creator);
        }
        if ($task->project?->owner) {
            $recipients->push($task->project->owner);
        }

        if ($alreadyNotifiedUserIds !== []) {
            $recipients = $recipients->reject(fn (User $u) => in_array((int) $u->id, $alreadyNotifiedUserIds, true));
        }

        $this->sendToUsers($recipients, $task, $actor, $eventType, $message, $extra, true);
    }
}
