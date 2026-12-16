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

class WorkspaceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $workspaces = $request->user()->workspaces()
            ->withCount('projects')
            ->get()
            ->map(fn ($ws) => [
                'id' => $ws->id,
                'name' => $ws->name,
                'slug' => $ws->slug,
                'description' => $ws->description,
                'role_name' => $ws->pivot->role_name,
                'projects_count' => $ws->projects_count,
            ]);

        return response()->json(['data' => $workspaces]);
    }

    public function store(Request $request, WorkspaceService $workspaceService): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $workspace = $workspaceService->createWorkspace($request->user(), $validated);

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
            'settings' => ['nullable', 'array'],
        ]);

        $workspace->update($validated);

        return response()->json(['data' => $workspace]);
    }

    public function destroy(Workspace $workspace): JsonResponse
    {
        Gate::authorize('delete', $workspace);
        $workspace->delete();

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
        WorkspaceService $workspaceService
    ): JsonResponse {
        Gate::authorize('manageMembers', $workspace);

        $validated = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'role_name' => ['required', 'string', 'max:60'],
        ]);

        if ($validated['role_name'] === 'Owner') {
            return response()->json(['message' => 'Cannot assign Owner directly.'], 422);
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
