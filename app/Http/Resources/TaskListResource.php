<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskListResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $total = $this->tasks_count ?? 0;
        $completed = $this->completed_tasks_count ?? 0;

        return [
            'id' => $this->id,
            'workspace_id' => $this->workspace_id,
            'project_id' => $this->project_id,
            'name' => $this->name,
            'description' => $this->description,
            'color' => $this->color,
            'position' => $this->position,
            'is_archived' => $this->is_archived,
            'tasks_count' => $total,
            'completed_tasks_count' => $completed,
            'progress' => $total > 0 ? (int) round(($completed / $total) * 100) : 0,
        ];
    }
}
