<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;
use App\Services\WorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class WorkspaceController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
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
            ->map(function (Workspace $ws) use ($user, $permissionService) {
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
                    'is_current' => (int) $user->current_workspace_id === (int) $ws->id,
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
            });

        return response()->json(['data' => $workspaces]);
    }

    public function store(Request $request, WorkspaceService $workspaceService): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', 'in:active,on_hold,archived'],
        ]);

        $workspace = $workspaceService->createWorkspace($request->user(), $validated);
        $request->user()->update(['current_workspace_id' => $workspace->id]);

        return response()->json(['data' => $workspace], 201);
    }

    public function show(Workspace $workspace): JsonResponse
    {
        Gate::authorize('view', $workspace);
        $workspace->load('statuses');

        return response()->json(['data' => $workspace]);
    }

    public function switchWorkspace(Request $request, Workspace $workspace): JsonResponse
    {
        Gate::authorize('view', $workspace);
        $request->user()->update(['current_workspace_id' => $workspace->id]);
        $workspace->load('statuses');

        return response()->json(['data' => $workspace]);
    }

    public function update(Request $request, Workspace $workspace): JsonResponse
    {
        Gate::authorize('update', $workspace);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'in:active,on_hold,archived'],
            'settings' => ['nullable', 'array'],
        ]);

        $workspace->update($validated);

        return response()->json(['data' => $workspace]);
    }

    public function destroy(Request $request, Workspace $workspace): JsonResponse
    {
        Gate::authorize('delete', $workspace);
        $user = $request->user();
        $wasCurrent = (int) $user->current_workspace_id === (int) $workspace->id;
        $workspace->delete();

        if ($wasCurrent) {
            $next = WorkspaceMember::where('user_id', $user->id)->first();
            $user->update(['current_workspace_id' => $next?->workspace_id]);
        }

        return response()->json(['message' => 'Workspace deleted.']);
    }

    public function members(Workspace $workspace): JsonResponse
    {
        Gate::authorize('view', $workspace);

        $members = WorkspaceMember::with('user:id,name,username,email,profile_picture')
            ->where('workspace_id', $workspace->id)
            ->get();

        return response()->json(['data' => $members]);
    }

    public function addMember(
        Request $request,
        Workspace $workspace,
        WorkspaceService $workspaceService,
        PermissionService $permissionService
    ): JsonResponse {
        Gate::authorize('manageMembers', $workspace);

        $validated = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'role_name' => ['required', 'string', 'max:60'],
        ]);

        if ($validated['role_name'] === 'Owner') {
            return response()->json(['message' => 'Cannot assign Owner directly.'], 422);
        }

        if (! $permissionService->isValidWorkspaceRole($workspace, $validated['role_name'])) {
            throw ValidationException::withMessages([
                'role_name' => ['The selected workspace role does not exist.'],
            ]);
        }

        $target = User::findOrFail($validated['user_id']);
        $member = $workspaceService->addMember($workspace, $target, $validated['role_name']);

        return response()->json(['data' => $member], 201);
    }

    public function updateMember(
        Request $request,
        Workspace $workspace,
        User $user,
        PermissionService $permissionService
    ): JsonResponse {
        Gate::authorize('manageMembers', $workspace);

        $validated = $request->validate([
            'role_name' => ['required', 'string', 'max:60'],
        ]);

        if ($workspace->owner_id === $user->id && $validated['role_name'] !== 'Owner') {
            return response()->json(['message' => 'Cannot demote workspace owner.'], 422);
        }

        if (! $permissionService->isValidWorkspaceRole($workspace, $validated['role_name'])) {
            throw ValidationException::withMessages([
                'role_name' => ['The selected workspace role does not exist.'],
            ]);
        }

        $member = WorkspaceMember::where('workspace_id', $workspace->id)
            ->where('user_id', $user->id)
            ->firstOrFail();

        $member->update(['role_name' => $validated['role_name']]);
        $permissionService->assignWorkspaceRole($user, $workspace, $validated['role_name']);

        return response()->json(['data' => $member]);
    }

    public function removeMember(Workspace $workspace, User $user): JsonResponse
    {
        Gate::authorize('manageMembers', $workspace);

        if ($workspace->owner_id === $user->id) {
            return response()->json(['message' => 'Cannot remove workspace owner.'], 422);
        }

        WorkspaceMember::where('workspace_id', $workspace->id)->where('user_id', $user->id)->delete();

        return response()->json(['message' => 'Member removed.']);
    }
}
