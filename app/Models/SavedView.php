<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedView extends Model
{
    protected $fillable = [
        'workspace_id',
        'user_id',
        'project_id',
        'name',
        'view_type',
        'filters',
        'sort',
        'group_by',
        'is_shared',
    ];

    protected function casts(): array
    {
        return [
            'filters' => 'array',
            'sort' => 'array',
            'is_shared' => 'boolean',
        ];
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
