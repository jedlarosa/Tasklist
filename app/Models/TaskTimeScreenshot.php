<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class TaskTimeScreenshot extends Model
{
    use HasFactory;

    protected $fillable = [
        'workspace_id',
        'task_id',
        'task_time_entry_id',
        'user_id',
        'file_path',
        'original_name',
        'mime_type',
        'file_size',
        'capture_source',
        'captured_at',
    ];

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
            'captured_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::deleting(function (TaskTimeScreenshot $screenshot) {
            if ($screenshot->file_path) {
                Storage::disk('local')->delete($screenshot->file_path);
            }
        });
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function timeEntry(): BelongsTo
    {
        return $this->belongsTo(TaskTimeEntry::class, 'task_time_entry_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
