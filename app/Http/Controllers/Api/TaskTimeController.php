<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TaskTimeEntryResource;
use App\Http\Resources\TaskTimeScreenshotResource;
use App\Models\Task;
use App\Models\TaskTimeEntry;
use App\Models\TaskTimeScreenshot;
use App\Services\ActivityLogger;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TaskTimeController extends Controller
{
    public function active(Request $request): JsonResponse
    {
        $entry = TaskTimeEntry::with([
            'user:id,name,username,profile_picture',
            'task.project:id,workspace_id,owner_id,name,color',
            'task.list:id,name',
            'task.status:id,name,color',
            'screenshots' => fn ($q) => $q->with('user:id,name,username')->latest('captured_at')->limit(12),
        ])
            ->where('user_id', $request->user()->id)
            ->where('is_running', true)
            ->latest('started_at')
            ->first();

        return response()->json([
            'data' => $entry ? (new TaskTimeEntryResource($entry))->resolve($request) : null,
        ]);
    }

    public function start(Request $request, Task $task, ActivityLogger $logger): JsonResponse
    {
        Gate::authorize('trackTime', $task);

        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $user = $request->user();
        $now = now();
        $stoppedPrevious = null;

        // Enforce a single active timer per user by finalizing any existing running entry.
        $runningEntries = TaskTimeEntry::with('task')
            ->where('user_id', $user->id)
            ->where('is_running', true)
            ->get();

        foreach ($runningEntries as $running) {
            $elapsed = max(1, $now->timestamp - $running->started_at->timestamp);
            $running->update([
                'ended_at' => $now,
                'duration_seconds' => $elapsed,
                'is_running' => false,
            ]);
            if ($running->task) {
                $this->syncTaskActualMinutes($running->task);
                $logger->logTask($running->task, $user, 'time_logged', 'Stopped timer ('.$this->formatSeconds($elapsed).')');
            }
            $stoppedPrevious = $running->id;
        }

        $entry = TaskTimeEntry::create([
            'workspace_id' => $task->workspace_id,
            'project_id' => $task->project_id,
            'task_id' => $task->id,
            'user_id' => $user->id,
            'mode' => 'timer',
            'started_at' => $now,
            'ended_at' => null,
            'duration_seconds' => 0,
            'note' => $validated['note'] ?? null,
            'is_running' => true,
        ]);

        $entry->load([
            'user:id,name,username,profile_picture',
            'task.project:id,workspace_id,owner_id,name,color',
            'task.list:id,name',
            'task.status:id,name,color',
            'screenshots',
        ]);

        $logger->logTask($task, $user, 'timer_started', "Started work timer on \"{$task->title}\"");

        return response()->json([
            'data' => (new TaskTimeEntryResource($entry))->resolve($request),
            'stopped_previous_entry_id' => $stoppedPrevious,
        ], 201);
    }

    public function stop(Request $request, TaskTimeEntry $entry, ActivityLogger $logger): JsonResponse
    {
        $user = $request->user();
        $task = $entry->task;

        $canManage = ($entry->user_id === $user->id && Gate::allows('trackTime', $task))
            || Gate::allows('delete', $task);
        abort_unless($canManage, 403);

        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        if ($entry->is_running) {
            $now = now();
            $elapsed = max(1, $now->timestamp - $entry->started_at->timestamp);

            $entry->update([
                'ended_at' => $now,
                'duration_seconds' => $elapsed,
                'is_running' => false,
                'note' => array_key_exists('note', $validated) ? $validated['note'] : $entry->note,
            ]);

            $this->syncTaskActualMinutes($task);
            $logger->logTask($task, $user, 'time_logged', 'Tracked '.$this->formatSeconds($elapsed).' via timer');
        }

        $entry->load(['user:id,name,username,profile_picture', 'task.project:id,workspace_id,owner_id,name,color', 'task.list:id,name', 'task.status:id,name,color', 'screenshots']);

        return response()->json([
            'data' => (new TaskTimeEntryResource($entry))->resolve($request),
            'task_actual_minutes' => $task->fresh()->actual_minutes,
        ]);
    }

    public function storeManual(Request $request, Task $task, ActivityLogger $logger): JsonResponse
    {
        Gate::authorize('trackTime', $task);

        $validated = $request->validate([
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:14400'],
            'started_at' => ['nullable', 'date'],
            'ended_at' => ['nullable', 'date', 'after:started_at'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $startedAt = isset($validated['started_at']) ? Carbon::parse($validated['started_at']) : null;
        $endedAt = isset($validated['ended_at']) ? Carbon::parse($validated['ended_at']) : null;

        if (isset($validated['duration_minutes'])) {
            $durationSeconds = (int) $validated['duration_minutes'] * 60;
            $endedAt = $endedAt ?? ($startedAt ? $startedAt->copy()->addSeconds($durationSeconds) : now());
            $startedAt = $startedAt ?? $endedAt->copy()->subSeconds($durationSeconds);
        } elseif ($startedAt && $endedAt) {
            $durationSeconds = max(60, $endedAt->timestamp - $startedAt->timestamp);
        } else {
            return response()->json([
                'message' => 'Provide either duration_minutes or a valid start/end range.',
                'errors' => ['duration_minutes' => ['Please enter duration minutes or start/end times.']],
            ], 422);
        }

        $entry = TaskTimeEntry::create([
            'workspace_id' => $task->workspace_id,
            'project_id' => $task->project_id,
            'task_id' => $task->id,
            'user_id' => $request->user()->id,
            'mode' => 'manual',
            'started_at' => $startedAt,
            'ended_at' => $endedAt,
            'duration_seconds' => $durationSeconds,
            'note' => $validated['note'] ?? null,
            'is_running' => false,
        ]);

        $this->syncTaskActualMinutes($task);

        $logger->logTask(
            $task,
            $request->user(),
            'time_logged',
            'Logged '.$this->formatSeconds($durationSeconds).' manually'.($entry->note ? ": {$entry->note}" : ''),
            ['mode' => 'manual', 'duration_seconds' => $durationSeconds]
        );

        $entry->load(['user:id,name,username,profile_picture', 'screenshots']);

        return response()->json([
            'data' => (new TaskTimeEntryResource($entry))->resolve($request),
            'task_actual_minutes' => $task->fresh()->actual_minutes,
        ], 201);
    }

    public function destroyEntry(Request $request, TaskTimeEntry $entry, ActivityLogger $logger): JsonResponse
    {
        $user = $request->user();
        $task = $entry->task;

        $canDelete = ($entry->user_id === $user->id && Gate::allows('trackTime', $task))
            || Gate::allows('delete', $task);
        abort_unless($canDelete, 403);

        foreach ($entry->screenshots as $screenshot) {
            Storage::disk('local')->delete($screenshot->file_path);
        }

        $entry->delete();
        $this->syncTaskActualMinutes($task);
        $logger->logTask($task, $user, 'time_entry_deleted', 'Removed a time entry');

        return response()->json([
            'message' => 'Time entry removed.',
            'task_actual_minutes' => $task->fresh()->actual_minutes,
        ]);
    }

    public function storeScreenshot(Request $request, TaskTimeEntry $entry): JsonResponse
    {
        $user = $request->user();
        $task = $entry->task;

        abort_unless($entry->user_id === $user->id && Gate::allows('trackTime', $task), 403);

        $validated = $request->validate([
            'file' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:5120'],
            'image_base64' => ['nullable', 'string', 'max:7500000'],
            'capture_source' => ['nullable', 'in:electron-desktop,browser-screen,manual,desktop'],
            'captured_at' => ['nullable', 'date'],
        ]);

        $source = $validated['capture_source'] ?? 'desktop';
        $capturedAt = isset($validated['captured_at']) ? Carbon::parse($validated['captured_at']) : now();
        $dir = "screenshots/workspace-{$entry->workspace_id}/task-{$entry->task_id}";

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store($dir, 'local');
            $mime = $file->getClientMimeType() ?: 'image/png';
            $size = (int) $file->getSize();
            $originalName = $file->getClientOriginalName();
        } elseif (! empty($validated['image_base64'])) {
            $raw = trim($validated['image_base64']);
            if (preg_match('/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/is', $raw, $matches)) {
                $raw = $matches[2];
            }

            $binary = base64_decode(preg_replace('/\s+/', '', $raw), true);
            if ($binary === false || strlen($binary) > 5 * 1024 * 1024) {
                return response()->json(['message' => 'Invalid or oversized screenshot payload.'], 422);
            }

            $info = @getimagesizefromstring($binary);
            $allowedTypes = [
                IMAGETYPE_PNG => ['ext' => 'png', 'mime' => 'image/png'],
                IMAGETYPE_JPEG => ['ext' => 'jpg', 'mime' => 'image/jpeg'],
                IMAGETYPE_WEBP => ['ext' => 'webp', 'mime' => 'image/webp'],
            ];

            if (! $info || ! isset($allowedTypes[$info[2]])) {
                return response()->json(['message' => 'Unsupported screenshot image format.'], 422);
            }

            $meta = $allowedTypes[$info[2]];
            $filename = 'capture-'.$capturedAt->format('Ymd-His').'-'.Str::lower(Str::random(6)).'.'.$meta['ext'];
            $path = "{$dir}/{$filename}";

            Storage::disk('local')->put($path, $binary);
            $mime = $meta['mime'];
            $size = strlen($binary);
            $originalName = $filename;
        } else {
            return response()->json(['message' => 'Provide an image file or base64 capture.'], 422);
        }

        $screenshot = TaskTimeScreenshot::create([
            'workspace_id' => $entry->workspace_id,
            'task_id' => $entry->task_id,
            'task_time_entry_id' => $entry->id,
            'user_id' => $user->id,
            'file_path' => $path,
            'original_name' => $originalName,
            'mime_type' => $mime,
            'file_size' => $size,
            'capture_source' => $source,
            'captured_at' => $capturedAt,
        ]);

        $screenshot->load('user:id,name,username,profile_picture');

        return response()->json([
            'data' => (new TaskTimeScreenshotResource($screenshot))->resolve($request),
        ], 201);
    }

    public function viewScreenshot(TaskTimeScreenshot $screenshot): StreamedResponse
    {
        Gate::authorize('view', $screenshot->task);
        abort_unless(Storage::disk('local')->exists($screenshot->file_path), 404);

        return Storage::disk('local')->response(
            $screenshot->file_path,
            $screenshot->original_name,
            [
                'Content-Type' => $screenshot->mime_type ?: 'image/png',
                'Cache-Control' => 'private, max-age=3600',
            ]
        );
    }

    public function destroyScreenshot(Request $request, TaskTimeScreenshot $screenshot): JsonResponse
    {
        $user = $request->user();
        $task = $screenshot->task;

        $canDelete = ($screenshot->user_id === $user->id && Gate::allows('trackTime', $task))
            || Gate::allows('delete', $task);
        abort_unless($canDelete, 403);

        Storage::disk('local')->delete($screenshot->file_path);
        $screenshot->delete();

        return response()->json(['message' => 'Screenshot removed.']);
    }

    private function syncTaskActualMinutes(Task $task): void
    {
        $totalSeconds = (int) $task->timeEntries()->sum('duration_seconds');
        $task->update([
            'actual_minutes' => $totalSeconds > 0 ? max(1, (int) round($totalSeconds / 60)) : 0,
        ]);
    }

    private function formatSeconds(int $seconds): string
    {
        if ($seconds < 60) {
            return "{$seconds}s";
        }
        $minutes = (int) floor($seconds / 60);
        $hours = (int) floor($minutes / 60);
        $remMinutes = $minutes % 60;

        return $hours > 0 ? "{$hours}h {$remMinutes}m" : "{$remMinutes}m";
    }
}
