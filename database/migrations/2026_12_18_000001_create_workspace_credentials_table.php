<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_credentials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 150);
            $table->string('category', 40)->default('general');
            $table->string('environment', 40)->default('production');
            $table->string('url', 500)->nullable();
            $table->string('username', 255)->nullable();
            $table->text('secret')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['workspace_id', 'category']);
        });

        // Grant new credential permissions to existing workspace default roles.
        if (Schema::hasTable('permissions') && Schema::hasTable('roles')) {
            $viewPerm = Permission::findOrCreate('view_workspace_credentials', 'web');
            $managePerm = Permission::findOrCreate('manage_workspace_credentials', 'web');

            Role::where('guard_name', 'web')
                ->whereIn('name', ['Owner', 'Admin', 'Manager'])
                ->get()
                ->each(fn (Role $role) => $role->givePermissionTo([$viewPerm, $managePerm]));

            Role::where('guard_name', 'web')
                ->where('name', 'Member')
                ->get()
                ->each(fn (Role $role) => $role->givePermissionTo([$viewPerm]));
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_credentials');
    }
};
