<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('task_time_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('mode', 20)->default('timer');
            $table->timestamp('started_at');
            $table->timestamp('ended_at')->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->string('note', 500)->nullable();
            $table->boolean('is_running')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'is_running']);
            $table->index(['task_id', 'started_at']);
            $table->index(['workspace_id', 'started_at']);
        });

        Schema::create('task_time_screenshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->foreignId('task_time_entry_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('file_path', 500);
            $table->string('original_name', 255);
            $table->string('mime_type', 100)->default('image/jpeg');
            $table->unsignedInteger('file_size')->default(0);
            $table->string('capture_source', 30)->default('desktop');
            $table->timestamp('captured_at');
            $table->timestamps();

            $table->index(['task_id', 'captured_at']);
            $table->index(['task_time_entry_id', 'captured_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_time_screenshots');
        Schema::dropIfExists('task_time_entries');
    }
};
