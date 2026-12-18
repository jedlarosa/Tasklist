<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\WorkspaceCredentialRequest;
use App\Http\Resources\WorkspaceCredentialResource;
use App\Models\Workspace;
use App\Models\WorkspaceCredential;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class WorkspaceCredentialController extends Controller
{
    public function index(Request $request, Workspace $workspace, PermissionService $permissionService): JsonResponse
    {
        Gate::authorize('viewCredentials', $workspace);

        $credentials = $workspace->credentials()
            ->with(['creator:id,name,username', 'updater:id,name,username'])
            ->latest('updated_at')
            ->get();

        return response()->json([
            'data' => WorkspaceCredentialResource::collection($credentials)->resolve($request),
            'can_manage' => $permissionService->hasWorkspacePermission(
                $request->user(),
                $workspace,
                'manage_workspace_credentials'
            ),
        ]);
    }

    public function store(
        WorkspaceCredentialRequest $request,
        Workspace $workspace,
        ActivityLogger $logger
    ): JsonResponse {
        Gate::authorize('manageCredentials', $workspace);

        $credential = WorkspaceCredential::create([
            ...$request->validated(),
            'workspace_id' => $workspace->id,
            'created_by' => $request->user()->id,
            'updated_by' => $request->user()->id,
        ]);
        $credential->load(['creator:id,name,username', 'updater:id,name,username']);

        $logger->log(
            $workspace->id,
            null,
            null,
            $request->user(),
            'credential_created',
            "Added workspace credential \"{$credential->title}\" ({$credential->category}).",
            ['credential_id' => $credential->id, 'category' => $credential->category]
        );

        return response()->json([
            'data' => (new WorkspaceCredentialResource($credential))->resolve($request),
        ], 201);
    }

    public function update(
        WorkspaceCredentialRequest $request,
        Workspace $workspace,
        WorkspaceCredential $credential,
        ActivityLogger $logger
    ): JsonResponse {
        Gate::authorize('manageCredentials', $workspace);
        abort_if($credential->workspace_id !== $workspace->id, 404);

        $credential->update([
            ...$request->validated(),
            'updated_by' => $request->user()->id,
        ]);
        $credential->load(['creator:id,name,username', 'updater:id,name,username']);

        $logger->log(
            $workspace->id,
            null,
            null,
            $request->user(),
            'credential_updated',
            "Updated workspace credential \"{$credential->title}\".",
            ['credential_id' => $credential->id, 'category' => $credential->category]
        );

        return response()->json([
            'data' => (new WorkspaceCredentialResource($credential))->resolve($request),
        ]);
    }

    public function destroy(
        Request $request,
        Workspace $workspace,
        WorkspaceCredential $credential,
        ActivityLogger $logger
    ): JsonResponse {
        Gate::authorize('manageCredentials', $workspace);
        abort_if($credential->workspace_id !== $workspace->id, 404);

        $title = $credential->title;
        $credentialId = $credential->id;
        $credential->delete();

        $logger->log(
            $workspace->id,
            null,
            null,
            $request->user(),
            'credential_deleted',
            "Removed workspace credential \"{$title}\".",
            ['credential_id' => $credentialId]
        );

        return response()->json(['message' => 'Credential deleted.']);
    }
}
