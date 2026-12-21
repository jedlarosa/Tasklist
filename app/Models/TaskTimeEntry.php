<?php

namespace App\Models;

use App\Support\TaskStorageCleanup;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TaskTimeEntry extends Model
{
    use HasFactory;

    protected $fillable = [
        'workspace_id',
        'project_id',
        'task_id',
        'user_id',
        'mode',
        'started_at',
        'ended_at',
        'duration_seconds',
        'note',
        'is_running',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'duration_seconds' => 'integer',
            'is_running' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::deleting(function (TaskTimeEntry $entry) {
            TaskStorageCleanup::deleteForTimeEntry($entry->id, $entry->workspace_id, $entry->task_id);
        });
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function screenshots(): HasMany
    {
        return $this->hasMany(TaskTimeScreenshot::class)->latest('captured_at');
    }
}
