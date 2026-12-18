<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkspaceCredential extends Model
{
    use HasFactory;

    public const CATEGORIES = [
        'wordpress',
        'server',
        'database',
        'hosting',
        'domain',
        'api',
        'email',
        'general',
    ];

    public const ENVIRONMENTS = [
        'production',
        'staging',
        'development',
        'other',
    ];

    protected $fillable = [
        'workspace_id',
        'created_by',
        'updated_by',
        'title',
        'category',
        'environment',
        'url',
        'username',
        'secret',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'secret' => 'encrypted',
            'notes' => 'encrypted',
        ];
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
