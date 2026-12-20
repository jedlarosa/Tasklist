<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskTimeEntryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $elapsedSeconds = $this->is_running && $this->started_at
            ? max(0, now()->timestamp - $this->started_at->timestamp)
            : (int) $this->duration_seconds;

        return [
            'id' => $this->id,
            'workspace_id' => $this->workspace_id,
            'project_id' => $this->project_id,
            'task_id' => $this->task_id,
            'user_id' => $this->user_id,
            'mode' => $this->mode,
            'started_at' => $this->started_at?->toISOString(),
            'ended_at' => $this->ended_at?->toISOString(),
            'duration_seconds' => (int) $this->duration_seconds,
            'elapsed_seconds' => $elapsedSeconds,
            'note' => $this->note,
            'is_running' => (bool) $this->is_running,
            'created_at' => $this->created_at?->toISOString(),
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'username' => $this->user->username,
                'profile_picture' => $this->user->profile_picture,
            ] : null),
            'task' => $this->whenLoaded('task', fn () => $this->task ? [
                'id' => $this->task->id,
                'title' => $this->task->title,
                'actual_minutes' => $this->task->actual_minutes,
                'project' => $this->task->relationLoaded('project') && $this->task->project ? [
                    'id' => $this->task->project->id,
                    'name' => $this->task->project->name,
                    'color' => $this->task->project->color,
                ] : null,
                'list' => $this->task->relationLoaded('list') && $this->task->list ? [
                    'id' => $this->task->list->id,
                    'name' => $this->task->list->name,
                ] : null,
                'status' => $this->task->relationLoaded('status') && $this->task->status ? [
                    'id' => $this->task->status->id,
                    'name' => $this->task->status->name,
                    'color' => $this->task->status->color,
                ] : null,
            ] : null),
            'screenshots' => $this->whenLoaded('screenshots', fn () => TaskTimeScreenshotResource::collection($this->screenshots)->resolve($request)),
        ];
    }
}
