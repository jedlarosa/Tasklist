<?php

namespace App\Console\Commands;

use App\Models\Task;
use App\Models\TaskTimeEntry;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\TaskNotifier;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ProcessTaskAutomations extends Command
{
    protected $signature = 'tasks:process-automations';

    protected $description = 'Send due/overdue task reminders and auto-close stale running timers';

    public function handle(TaskNotifier $notifier, ActivityLogger $logger): int
    {
        $closedTimers = $this->closeStaleTimers($logger);
        $notifiedCount = $this->notifyDueAndOverdueTasks($notifier);

        $this->info("Processed automations: {$notifiedCount} task reminders dispatched, {$closedTimers} stale timers closed.");

        return self::SUCCESS;
    }

    private function closeStaleTimers(ActivityLogger $logger): int
    {
        $cutoff = now()->subHours(12);
        $staleEntries = TaskTimeEntry::with(['task', 'user'])
            ->where('is_running', true)
            ->where('started_at', '<=', $cutoff)
            ->get();

        $closed = 0;
        foreach ($staleEntries as $entry) {
            $cappedEnd = $entry->started_at->copy()->addHours(12);
            $elapsed = 12 * 3600;

            $entry->update([
                'ended_at' => $cappedEnd,
                'duration_seconds' => $elapsed,
                'is_running' => false,
                'note' => trim(($entry->note ? $entry->note.' ' : '').'(Auto-stopped at 12h cap)'),
            ]);

            if ($entry->task) {
                $totalSeconds = (int) TaskTimeEntry::where('task_id', $entry->task_id)->sum('duration_seconds');
                $entry->task->update([
                    'actual_minutes' => $totalSeconds > 0 ? (int) ceil($totalSeconds / 60) : null,
                ]);

                if ($entry->user) {
                    $logger->logTask(
                        $entry->task,
                        $entry->user,
                        'time_logged',
                        'Auto-stopped stale running timer at 12h cap'
                    );
                }
            }

            $closed++;
        }

        return $closed;
    }

    private function notifyDueAndOverdueTasks(TaskNotifier $notifier): int
    {
        $today = today()->toDateString();
        $tomorrow = today()->addDay()->toDateString();

        $tasks = Task::with(['assignees', 'creator', 'project.owner', 'status'])
            ->whereNull('completed_at')
            ->where('is_archived', false)
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<=', $tomorrow)
            ->get();

        $notified = 0;

        foreach ($tasks as $task) {
            $dueDateStr = $task->due_date?->toDateString();
            if (! $dueDateStr) {
                continue;
            }

            $isOverdue = $dueDateStr < $today;
            $eventType = $isOverdue ? 'overdue' : 'due_soon';
            $message = $isOverdue
                ? "Overdue task: \"{$task->title}\" was due on {$dueDateStr}"
                : "Upcoming deadline: \"{$task->title}\" is due on {$dueDateStr}";

            $candidates = collect($task->assignees);
            if ($task->creator) {
                $candidates->push($task->creator);
            }
            $candidates = $candidates->filter(fn ($u) => $u instanceof User)->unique('id');

            $actor = $task->project?->owner ?? $task->creator ?? $candidates->first();
            if (! $actor) {
                continue;
            }

            $freshRecipients = $candidates->reject(function (User $recipient) use ($task, $eventType) {
                return $this->alreadyNotifiedToday($recipient->id, $task->id, $eventType);
            });

            if ($freshRecipients->isEmpty()) {
                continue;
            }

            $notifier->sendToUsers($freshRecipients, $task, $actor, $eventType, $message, [
                'due_date' => $dueDateStr,
            ], excludeActor: false);

            $notified++;
        }

        return $notified;
    }

    private function alreadyNotifiedToday(int $userId, int $taskId, string $eventType): bool
    {
        $rows = DB::table('notifications')
            ->where('notifiable_type', User::class)
            ->where('notifiable_id', $userId)
            ->whereDate('created_at', today())
            ->pluck('data');

        foreach ($rows as $raw) {
            $decoded = is_string($raw) ? json_decode($raw, true) : (array) $raw;
            if ((int) ($decoded['task_id'] ?? 0) === $taskId && ($decoded['event_type'] ?? '') === $eventType) {
                return true;
            }
        }

        return false;
    }
}
