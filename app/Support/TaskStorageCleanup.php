<?php

namespace App\Support;

use App\Models\Task;
use App\Models\TaskAttachment;
use App\Models\TaskTimeScreenshot;
use Illuminate\Support\Facades\Storage;

class TaskStorageCleanup
{
    /**
     * Collect a task's ID plus all recursive descendant subtask IDs, then delete their files.
     */
    public static function deleteForTask(Task $task): void
    {
        self::deleteForTaskIds([$task->id], $task->workspace_id);
    }

    /**
     * Delete all screenshots and attachments stored for the given task IDs and their subtasks.
     *
     * @param  array<int, int|string>  $taskIds
     */
    public static function deleteForTaskIds(array $taskIds, ?int $workspaceId = null): void
    {
        if ($taskIds === []) {
            return;
        }

        $taskIds = self::collectTaskTreeIds($taskIds);

        $disk = Storage::disk('local');

        $screenshotPaths = TaskTimeScreenshot::whereIn('task_id', $taskIds)
            ->pluck('file_path')
            ->filter()
            ->all();
        if ($screenshotPaths !== []) {
            $disk->delete($screenshotPaths);
        }

        $attachmentPaths = TaskAttachment::whereIn('task_id', $taskIds)
            ->pluck('file_path')
            ->filter()
            ->all();
        if ($attachmentPaths !== []) {
            $disk->delete($attachmentPaths);
        }

        if ($workspaceId) {
            foreach ($taskIds as $id) {
                $disk->deleteDirectory("screenshots/workspace-{$workspaceId}/task-{$id}");
            }
        }
    }

    /**
     * Delete all screenshot files belonging to a single time entry and remove empty task dir if empty.
     */
    public static function deleteForTimeEntry(int $entryId, int $workspaceId, int $taskId): void
    {
        $disk = Storage::disk('local');
        $paths = TaskTimeScreenshot::where('task_time_entry_id', $entryId)
            ->pluck('file_path')
            ->filter()
            ->all();

        if ($paths !== []) {
            $disk->delete($paths);
        }

        $taskDir = "screenshots/workspace-{$workspaceId}/task-{$taskId}";
        if ($disk->exists($taskDir) && $disk->files($taskDir) === []) {
            $disk->deleteDirectory($taskDir);
        }
    }

    /**
     * Delete all screenshot and attachment files under an entire workspace.
     */
    public static function deleteForWorkspace(int $workspaceId): void
    {
        $disk = Storage::disk('local');

        $screenshotPaths = TaskTimeScreenshot::where('workspace_id', $workspaceId)
            ->pluck('file_path')
            ->filter()
            ->all();
        if ($screenshotPaths !== []) {
            $disk->delete($screenshotPaths);
        }

        $taskIds = Task::where('workspace_id', $workspaceId)->pluck('id')->all();
        if ($taskIds !== []) {
            $attachmentPaths = TaskAttachment::whereIn('task_id', $taskIds)
                ->pluck('file_path')
                ->filter()
                ->all();
            if ($attachmentPaths !== []) {
                $disk->delete($attachmentPaths);
            }
        }

        $disk->deleteDirectory("screenshots/workspace-{$workspaceId}");
        $disk->deleteDirectory("attachments/workspace-{$workspaceId}");
    }

    /**
     * Recursively collect task IDs including nested subtasks.
     *
     * @param  array<int, int|string>  $rootIds
     * @return array<int, int>
     */
    private static function collectTaskTreeIds(array $rootIds): array
    {
        $collected = array_values(array_unique(array_map('intval', $rootIds)));
        $frontier = $collected;

        while ($frontier !== []) {
            $children = Task::whereIn('parent_id', $frontier)->pluck('id')->map(fn ($id) => (int) $id)->all();
            $next = array_values(array_diff($children, $collected));
            if ($next === []) {
                break;
            }
            $collected = array_values(array_merge($collected, $next));
            $frontier = $next;
        }

        return $collected;
    }
}
