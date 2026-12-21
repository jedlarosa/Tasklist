<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class TaskAttachment extends Model
{
    protected static function booted(): void
    {
        static::deleting(function (TaskAttachment $attachment) {
            if ($attachment->file_path) {
                Storage::disk('local')->delete($attachment->file_path);
            }
        });
    }

    protected $fillable = [
        'task_id',
        'user_id',
        'original_name',
        'file_path',
        'mime_type',
        'file_size',
    ];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
