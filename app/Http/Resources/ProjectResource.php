<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $totalTasks = $this->tasks_count ?? $this->tasks()->whereNull('parent_id')->count();
        $completedTasks = $this->completed_tasks_count ?? $this->tasks()->whereNull('parent_id')->whereNotNull('completed_at')->count();

        return [
            'id' => $this->id,
            'workspace_id' => $this->workspace_id,
            'owner_id' => $this->owner_id,
            'name' => $this->name,
            'description' => $this->description,
            'icon' => $this->icon,
            'color' => $this->color,
            'status' => $this->status,
            'start_date' => $this->start_date?->toDateString(),
            'due_date' => $this->due_date?->toDateString(),
            'is_archived' => $this->is_archived,
            'total_tasks' => $totalTasks,
            'completed_tasks' => $completedTasks,
            'progress' => $totalTasks > 0 ? (int) round(($completedTasks / $totalTasks) * 100) : 0,
            'owner' => $this->whenLoaded('owner', fn () => (new UserSummaryResource($this->owner))->resolve()),
            'lists' => $this->whenLoaded('lists', fn () => TaskListResource::collection($this->lists)->resolve()),
            'members' => $this->whenLoaded('members', fn () => $this->members->map(fn ($member) => [
                'id' => $member->id,
                'name' => $member->name,
                'username' => $member->username,
                'email' => $member->email,
                'profile_picture' => $member->profile_picture,
                'role' => $member->pivot->role,
                'permission_overrides' => $member->pivot->permission_overrides,
            ])),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
