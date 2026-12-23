<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;

class TaskResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'workspace_id' => $this->workspace_id,
            'project_id' => $this->project_id,
            'task_list_id' => $this->task_list_id,
            'parent_id' => $this->parent_id,
            'status_id' => $this->status_id,
            'creator_id' => $this->creator_id,
            'title' => $this->title,
            'description' => $this->description,
            'priority' => $this->priority,
            'start_date' => $this->start_date?->toDateString(),
            'due_date' => $this->due_date?->toDateString(),
            'estimated_minutes' => $this->estimated_minutes,
            'actual_minutes' => $this->actual_minutes,
            'tracked_seconds' => (int) ($this->tracked_seconds ?? ($this->relationLoaded('timeEntries') ? $this->timeEntries->sum('duration_seconds') : ($this->actual_minutes ? $this->actual_minutes * 60 : 0))),
            'position' => $this->position,
            'is_archived' => $this->is_archived,
            'completed_at' => $this->completed_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'status' => $this->whenLoaded('status', fn () => [
                'id' => $this->status->id,
                'name' => $this->status->name,
                'slug' => $this->status->slug,
                'color' => $this->status->color,
                'is_completed' => $this->status->is_completed,
            ]),
            'project' => $this->whenLoaded('project', fn () => [
                'id' => $this->project->id,
                'name' => $this->project->name,
                'color' => $this->project->color,
                'lists' => $this->project->relationLoaded('lists')
                    ? $this->project->lists->map(fn ($l) => ['id' => $l->id, 'name' => $l->name])->values()->all()
                    : null,
            ]),
            'list' => $this->whenLoaded('list', fn () => [
                'id' => $this->list->id,
                'name' => $this->list->name,
            ]),
            'creator' => $this->whenLoaded('creator', fn () => (new UserSummaryResource($this->creator))->resolve()),
            'assignees' => $this->whenLoaded('assignees', fn () => $this->assignees->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'username' => $u->username,
                'email' => $u->email,
                'profile_picture' => $u->profile_picture,
            ])->values()->all()),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->map(fn ($tag) => [
                'id' => $tag->id,
                'name' => $tag->name,
                'color' => $tag->color,
            ])->values()->all()),
            'subtasks_count' => $this->subtasks_count ?? ($this->relationLoaded('subtasks') ? $this->subtasks->count() : 0),
            'completed_subtasks_count' => $this->completed_subtasks_count ?? ($this->relationLoaded('subtasks') ? $this->subtasks->whereNotNull('completed_at')->count() : 0),
            'comments_count' => $this->comments_count ?? ($this->relationLoaded('comments') ? $this->comments->count() : 0),
            'attachments_count' => $this->attachments_count ?? ($this->relationLoaded('attachments') ? $this->attachments->count() : 0),
            'screenshots_count' => $this->time_screenshots_count ?? ($this->relationLoaded('timeScreenshots') ? $this->timeScreenshots->count() : 0),
            'can_track_time' => $request->user() ? Gate::forUser($request->user())->allows('trackTime', $this->resource) : false,
            'subtasks' => $this->whenLoaded('subtasks', fn () => TaskResource::collection($this->subtasks)->resolve()),
            'comments' => $this->whenLoaded('comments', fn () => $this->comments->map(fn ($comment) => [
                'id' => $comment->id,
                'body' => $comment->body,
                'mentions' => $comment->mentions,
                'edited_at' => $comment->edited_at?->toISOString(),
                'created_at' => $comment->created_at?->toISOString(),
                'user' => $comment->user ? [
                    'id' => $comment->user->id,
                    'name' => $comment->user->name,
                    'username' => $comment->user->username,
                    'profile_picture' => $comment->user->profile_picture,
                ] : null,
            ])),
            'attachments' => $this->whenLoaded('attachments', fn () => $this->attachments->map(fn ($att) => [
                'id' => $att->id,
                'original_name' => $att->original_name,
                'mime_type' => $att->mime_type,
                'file_size' => $att->file_size,
                'created_at' => $att->created_at?->toISOString(),
                'download_url' => route('api.attachments.download', $att->id),
            ])),
            'activities' => $this->whenLoaded('activities', fn () => $this->activities->map(fn ($act) => [
                'id' => $act->id,
                'action' => $act->action,
                'description' => $act->description,
                'properties' => $act->properties,
                'created_at' => $act->created_at?->toISOString(),
                'user' => $act->user ? [
                    'id' => $act->user->id,
                    'name' => $act->user->name,
                    'username' => $act->user->username,
                ] : null,
            ])),
            'time_entries' => $this->whenLoaded('timeEntries', fn () => TaskTimeEntryResource::collection($this->timeEntries)->resolve($request)),
            'time_screenshots' => $this->whenLoaded('timeScreenshots', fn () => TaskTimeScreenshotResource::collection($this->timeScreenshots)->resolve($request)),
        ];
    }
}
