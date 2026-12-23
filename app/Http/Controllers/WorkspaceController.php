<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\TaskStatus;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use App\Models\WorkspaceMember;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use App\Services\WorkspaceService;
use App\Support\WorkspaceContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class WorkspaceController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): Response
    {
        $user = $request->user();
        $currentWorkspace = WorkspaceContext::resolve($user);

        $workspaces = $user->workspaces()
            ->with('owner:id,name,username,email,profile_picture')
            ->withCount([
                'workspaceMembers as members_count',
                'projects as projects_count',
                'credentials as credentials_count',
                'tasks as tasks_count' => fn ($q) => $q->whereNull('parent_id')->where('is_archived', false),
                'tasks as completed_tasks_count' => fn ($q) => $q->whereNull('parent_id')->where('is_archived', false)->whereNotNull('completed_at'),
                'tasks as overdue_tasks_count' => fn ($q) => $q->whereNull('parent_id')->where('is_archived', false)->whereNull('completed_at')->whereDate('due_date', '<', today()),
            ])
            ->orderBy('workspaces.name')
            ->get()
            ->map(function (Workspace $ws) use ($user, $currentWorkspace, $permissionService) {
                $total = (int) $ws->tasks_count;
                $completed = (int) $ws->completed_tasks_count;

                return [
                    'id' => $ws->id,
                    'name' => $ws->name,
                    'slug' => $ws->slug,
                    'status' => $ws->status ?? 'active',
                    'description' => $ws->description,
                    'owner_id' => $ws->owner_id,
                    'owner' => $ws->owner,
                    'role_name' => $ws->pivot->role_name,
                    'is_current' => $currentWorkspace?->id === $ws->id,
                    'members_count' => (int) $ws->members_count,
                    'projects_count' => (int) $ws->projects_count,
                    'credentials_count' => (int) $ws->credentials_count,
                    'tasks_count' => $total,
                    'completed_tasks_count' => $completed,
                    'overdue_tasks_count' => (int) $ws->overdue_tasks_count,
                    'completion_rate' => $total > 0 ? (int) round(($completed / $total) * 100) : 0,
                    'can_edit' => $permissionService->hasWorkspacePermission($user, $ws, 'edit_workspace'),
                    'can_delete' => $ws->owner_id === $user->id || $permissionService->hasWorkspacePermission($user, $ws, 'delete_workspace'),
                    'can_view_credentials' => $permissionService->hasWorkspacePermission($user, $ws, 'view_workspace_credentials'),
                    'can_manage_credentials' => $permissionService->hasWorkspacePermission($user, $ws, 'manage_workspace_credentials'),
                    'created_at' => $ws->created_at?->toDateString(),
                ];
            })
            ->values();

        return Inertia::render('Workspaces/Index', [
            'workspaces' => $workspaces,
        ]);
    }

    public function settings(Request $request, PermissionService $permissionService): Response
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        Gate::authorize('view', $workspace);

        $members = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspace->id)
            ->get()
            ->map(fn ($m) => [
                'id' => $m->id,
                'user_id' => $m->user_id,
                'role_name' => $m->role_name,
                'joined_at' => $m->joined_at?->toDateTimeString(),
                'user' => $m->user,
            ]);

        $invitations = WorkspaceInvitation::with('inviter:id,name')
            ->where('workspace_id', $workspace->id)
            ->whereNull('accepted_at')
            ->latest()
            ->get();

        $registrar = app(PermissionRegistrar::class);
        $previous = $registrar->getPermissionsTeamId();
        $registrar->setPermissionsTeamId($workspace->id);
        $roles = Role::with('permissions:id,name')
            ->where('workspace_id', $workspace->id)
            ->get()
            ->map(fn ($role) => [
                'id' => $role->id,
                'name' => $role->name,
                'is_default' => array_key_exists($role->name, PermissionService::DEFAULT_ROLE_PERMISSIONS),
                'permissions' => $role->permissions->pluck('name')->values(),
            ]);
        $registrar->setPermissionsTeamId($previous);

        $statuses = TaskStatus::where('workspace_id', $workspace->id)
            ->orderBy('position')
            ->get();

        $tags = $workspace->tags()->orderBy('name')->get();

        return Inertia::render('Settings/Workspace', [
            'workspaceDetails' => $workspace,
            'members' => $members,
            'invitations' => $invitations,
            'roles' => $roles,
            'allPermissions' => PermissionService::ALL_PERMISSIONS,
            'statuses' => $statuses,
            'tags' => $tags,
        ]);
    }

    public function store(Request $request, WorkspaceService $workspaceService): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', 'in:active,on_hold,archived'],
        ]);

        $workspace = $workspaceService->createWorkspace($request->user(), $validated);
        $request->user()->update(['current_workspace_id' => $workspace->id]);

        return back()->with('success', "Workspace \"{$workspace->name}\" created.");
    }

    public function switchWorkspace(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('view', $workspace);
        $request->user()->update(['current_workspace_id' => $workspace->id]);

        return redirect()->route('dashboard')->with('success', "Switched to {$workspace->name}.");
    }

    public function update(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('update', $workspace);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', 'in:active,on_hold,archived'],
            'settings' => ['nullable', 'array'],
        ]);

        $workspace->update($validated);

        return back()->with('success', 'Workspace updated.');
    }

    public function destroy(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('delete', $workspace);

        $user = $request->user();
        $workspace->delete();

        $nextWorkspace = WorkspaceMember::where('user_id', $user->id)->first();
        $user->update(['current_workspace_id' => $nextWorkspace?->workspace_id]);

        return redirect()->route('workspaces.index')->with('success', 'Workspace deleted.');
    }

    public function transferOwnership(
        Request $request,
        Workspace $workspace,
        PermissionService $permissionService,
        ActivityLogger $logger
    ): RedirectResponse {
        abort_if($workspace->owner_id !== $request->user()->id, 403);

        $validated = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
        ]);

        $newOwner = User::findOrFail($validated['user_id']);
        $newMember = WorkspaceMember::where('workspace_id', $workspace->id)
            ->where('user_id', $newOwner->id)
            ->firstOrFail();

        $oldMember = WorkspaceMember::where('workspace_id', $workspace->id)
            ->where('user_id', $request->user()->id)
            ->first();

        $workspace->update(['owner_id' => $newOwner->id]);
        $newMember->update(['role_name' => 'Owner']);
        $permissionService->assignWorkspaceRole($newOwner, $workspace, 'Owner');

        if ($oldMember) {
            $oldMember->update(['role_name' => 'Admin']);
            $permissionService->assignWorkspaceRole($request->user(), $workspace, 'Admin');
        }

        $logger->log($workspace->id, null, null, $request->user(), 'ownership_transferred', "Transferred ownership to {$newOwner->name}");

        return back()->with('success', "Ownership transferred to {$newOwner->name}.");
    }

    public function invite(Request $request, Workspace $workspace, PermissionService $permissionService): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);

        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'role_name' => ['required', 'string', 'max:60'],
        ]);

        if ($validated['role_name'] === 'Owner') {
            return back()->with('error', 'Cannot invite a user directly as Owner.');
        }

        if (! $permissionService->isValidWorkspaceRole($workspace, $validated['role_name'])) {
            throw ValidationException::withMessages([
                'role_name' => 'The selected workspace role does not exist.',
            ]);
        }

        $existingUser = User::where('email', $validated['email'])->first();
        if ($existingUser && WorkspaceMember::where('workspace_id', $workspace->id)->where('user_id', $existingUser->id)->exists()) {
            return back()->with('error', 'User is already a member of this workspace.');
        }

        $invitation = WorkspaceInvitation::create([
            'workspace_id' => $workspace->id,
            'invited_by' => $request->user()->id,
            'email' => $validated['email'],
            'role_name' => $validated['role_name'],
            'token' => Str::random(48),
            'expires_at' => now()->addDays(7),
        ]);

        $acceptUrl = route('invitations.accept', $invitation->token);
        $registerUrl = route('register', ['invitation' => $invitation->token]);

        try {
            $this->sendInvitationEmail($invitation, $workspace, $request->user()->name, $acceptUrl, $registerUrl);
        } catch (\Throwable $e) {
            Log::error('Workspace invitation email failed', [
                'email' => $invitation->email,
                'error' => $e->getMessage(),
            ]);

            return back()->with('error', "Invitation created, but email failed to send: {$e->getMessage()}");
        }

        return back()->with('success', "Invitation sent to {$invitation->email}.");
    }

    public function resendInvitation(Request $request, Workspace $workspace, WorkspaceInvitation $invitation): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);
        abort_if($invitation->workspace_id !== $workspace->id, 404);

        $invitation->update(['expires_at' => now()->addDays(7)]);
        $acceptUrl = route('invitations.accept', $invitation->token);
        $registerUrl = route('register', ['invitation' => $invitation->token]);

        try {
            $this->sendInvitationEmail($invitation, $workspace, $request->user()->name, $acceptUrl, $registerUrl);
        } catch (\Throwable $e) {
            Log::error('Workspace invitation resend failed', [
                'email' => $invitation->email,
                'error' => $e->getMessage(),
            ]);

            return back()->with('error', "Failed to resend invitation email: {$e->getMessage()}");
        }

        return back()->with('success', "Invitation re-sent to {$invitation->email}.");
    }

    public function cancelInvitation(Workspace $workspace, WorkspaceInvitation $invitation): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);
        abort_if($invitation->workspace_id !== $workspace->id, 404);
        $invitation->delete();

        return back()->with('success', 'Invitation cancelled.');
    }

    private function sendInvitationEmail(
        WorkspaceInvitation $invitation,
        Workspace $workspace,
        string $inviterName,
        string $acceptUrl,
        string $registerUrl
    ): void {
        $body = "Hi,\n\n"
            ."{$inviterName} has invited you to join the \"{$workspace->name}\" workspace on CyberWrath Projects as {$invitation->role_name}.\n\n"
            ."If you already have an account, accept here:\n{$acceptUrl}\n\n"
            ."If you are new, create your account here:\n{$registerUrl}\n\n"
            ."This invitation expires on {$invitation->expires_at->toFormattedDateString()}.\n";

        Mail::raw($body, function ($message) use ($invitation, $workspace) {
            $message->to($invitation->email)
                ->subject("Invitation to join {$workspace->name} on CyberWrath Projects");
        });
    }

    public function acceptInvitation(Request $request, string $token, WorkspaceService $workspaceService): RedirectResponse
    {
        $invitation = WorkspaceInvitation::with('workspace')
            ->where('token', $token)
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->firstOrFail();

        $user = $request->user();
        if (! $user) {
            $hasAccount = User::where('email', $invitation->email)->exists();

            return $hasAccount
                ? redirect()->guest(route('login'))
                : redirect()->route('register', ['invitation' => $invitation->token]);
        }
        if (strtolower($user->email) !== strtolower($invitation->email)) {
            abort(403, 'This invitation was issued for a different email address.');
        }

        $workspaceService->addMember($invitation->workspace, $user, $invitation->role_name);
        $invitation->update(['accepted_at' => now()]);
        $user->update(['current_workspace_id' => $invitation->workspace_id]);

        return redirect()->route('dashboard')->with('success', "Joined {$invitation->workspace->name}.");
    }

    public function updateMemberRole(
        Request $request,
        Workspace $workspace,
        User $user,
        PermissionService $permissionService,
        ActivityLogger $logger
    ): RedirectResponse {
        Gate::authorize('manageMembers', $workspace);

        $validated = $request->validate([
            'role_name' => ['required', 'string', 'max:60'],
        ]);

        if (! $permissionService->isValidWorkspaceRole($workspace, $validated['role_name'])) {
            throw ValidationException::withMessages([
                'role_name' => 'The selected workspace role does not exist.',
            ]);
        }

        if ($workspace->owner_id === $user->id && $validated['role_name'] !== 'Owner') {
            return back()->with('error', 'Transfer ownership before changing the owner role.');
        }

        $member = WorkspaceMember::where('workspace_id', $workspace->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $oldRole = $member->role_name;
        $member->update(['role_name' => $validated['role_name']]);
        $permissionService->assignWorkspaceRole($user, $workspace, $validated['role_name']);

        $logger->log(
            $workspace->id,
            null,
            null,
            $request->user(),
            'permission_changed',
            "Changed {$user->name}'s role from {$oldRole} to {$validated['role_name']}"
        );

        return back()->with('success', 'Member role updated.');
    }

    public function removeMember(Request $request, Workspace $workspace, User $user): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);

        if ($workspace->owner_id === $user->id) {
            return back()->with('error', 'Cannot remove the workspace owner.');
        }

        WorkspaceMember::where('workspace_id', $workspace->id)->where('user_id', $user->id)->delete();

        if ($user->current_workspace_id === $workspace->id) {
            $next = WorkspaceMember::where('user_id', $user->id)->first();
            $user->update(['current_workspace_id' => $next?->workspace_id]);
        }

        return back()->with('success', 'Member removed.');
    }

    public function storeRole(Request $request, Workspace $workspace, PermissionService $permissionService): RedirectResponse
    {
        Gate::authorize('manageSettings', $workspace);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string'],
        ]);

        $permissionService->ensureGlobalPermissionsExist();
        $validPermissions = array_values(array_intersect($validated['permissions'], PermissionService::ALL_PERMISSIONS));

        $registrar = app(PermissionRegistrar::class);
        $previous = $registrar->getPermissionsTeamId();
        $registrar->setPermissionsTeamId($workspace->id);

        try {
            $role = Role::firstOrCreate([
                'name' => $validated['name'],
                'guard_name' => 'web',
                'workspace_id' => $workspace->id,
            ]);
            $role->syncPermissions($validPermissions);
        } finally {
            $registrar->setPermissionsTeamId($previous);
        }

        return back()->with('success', "Role \"{$validated['name']}\" saved.");
    }

    public function destroyRole(
        Request $request,
        Workspace $workspace,
        Role $role,
        PermissionService $permissionService
    ): RedirectResponse {
        Gate::authorize('manageSettings', $workspace);
        abort_if((int) $role->workspace_id !== (int) $workspace->id, 404);

        if (array_key_exists($role->name, PermissionService::DEFAULT_ROLE_PERMISSIONS)) {
            return back()->with('error', 'Default workspace roles cannot be deleted.');
        }

        DB::transaction(function () use ($workspace, $role, $permissionService) {
            $affectedMembers = WorkspaceMember::with('user')
                ->where('workspace_id', $workspace->id)
                ->where('role_name', $role->name)
                ->get();

            foreach ($affectedMembers as $member) {
                $member->update(['role_name' => 'Member']);
                if ($member->user) {
                    $permissionService->assignWorkspaceRole($member->user, $workspace, 'Member');
                }
            }

            $registrar = app(PermissionRegistrar::class);
            $previous = $registrar->getPermissionsTeamId();
            $registrar->setPermissionsTeamId($workspace->id);
            try {
                $role->delete();
            } finally {
                $registrar->setPermissionsTeamId($previous);
            }
        });

        return back()->with('success', "Role \"{$role->name}\" deleted; affected members reassigned to Member.");
    }

    public function storeStatus(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('manageSettings', $workspace);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'color' => ['required', 'string', 'max:20'],
            'is_completed' => ['boolean'],
        ]);

        $maxPos = TaskStatus::where('workspace_id', $workspace->id)->max('position') ?? 0;

        TaskStatus::create([
            'workspace_id' => $workspace->id,
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']).'-'.Str::lower(Str::random(4)),
            'color' => $validated['color'],
            'position' => $maxPos + 1,
            'is_completed' => $validated['is_completed'] ?? false,
        ]);

        return back()->with('success', 'Status added.');
    }

    public function updateStatus(Request $request, Workspace $workspace, TaskStatus $status): RedirectResponse
    {
        Gate::authorize('manageSettings', $workspace);
        abort_if($status->workspace_id !== $workspace->id, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'color' => ['required', 'string', 'max:20'],
            'is_completed' => ['boolean'],
        ]);

        $status->update($validated);

        return back()->with('success', 'Status updated.');
    }

    public function deleteStatus(Request $request, Workspace $workspace, TaskStatus $status): RedirectResponse
    {
        Gate::authorize('manageSettings', $workspace);
        abort_if($status->workspace_id !== $workspace->id, 404);

        if ($status->is_default) {
            return back()->with('error', 'Cannot delete the default status.');
        }

        $fallbackStatus = TaskStatus::where('workspace_id', $workspace->id)
            ->where('id', '!=', $status->id)
            ->orderByDesc('is_default')
            ->orderBy('position')
            ->first();

        DB::transaction(function () use ($workspace, $status, $fallbackStatus) {
            if ($fallbackStatus) {
                Task::where('workspace_id', $workspace->id)
                    ->where('status_id', $status->id)
                    ->update([
                        'status_id' => $fallbackStatus->id,
                        'completed_at' => $fallbackStatus->is_completed ? now() : null,
                    ]);
            }

            $status->delete();
        });

        return back()->with('success', 'Status deleted.');
    }
}
