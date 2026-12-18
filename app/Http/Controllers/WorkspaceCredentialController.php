<?php

namespace App\Http\Controllers;

use App\Http\Requests\WorkspaceCredentialRequest;
use App\Http\Resources\WorkspaceCredentialResource;
use App\Models\Workspace;
use App\Models\WorkspaceCredential;
use App\Services\ActivityLogger;
use App\Services\PermissionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceCredentialController extends Controller
{
    public function index(Request $request, Workspace $workspace, PermissionService $permissionService): Response
    {
        Gate::authorize('viewCredentials', $workspace);
        $user = $request->user();

        $credentials = $workspace->credentials()
            ->with(['creator:id,name,username', 'updater:id,name,username'])
            ->latest('updated_at')
            ->get();

        $accessibleWorkspaces = $user->workspaces()
            ->orderBy('workspaces.name')
            ->get()
            ->filter(fn (Workspace $ws) => $permissionService->hasWorkspacePermission($user, $ws, 'view_workspace_credentials'))
            ->map(fn (Workspace $ws) => [
                'id' => $ws->id,
                'name' => $ws->name,
                'slug' => $ws->slug,
                'status' => $ws->status ?? 'active',
            ])
            ->values();

        return Inertia::render('Workspaces/Credentials', [
            'workspaceDetails' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'slug' => $workspace->slug,
                'status' => $workspace->status ?? 'active',
            ],
            'credentials' => WorkspaceCredentialResource::collection($credentials)->resolve($request),
            'accessibleWorkspaces' => $accessibleWorkspaces,
            'canManage' => $permissionService->hasWorkspacePermission($user, $workspace, 'manage_workspace_credentials'),
            'categories' => WorkspaceCredential::CATEGORIES,
            'environments' => WorkspaceCredential::ENVIRONMENTS,
        ]);
    }

    public function store(
        WorkspaceCredentialRequest $request,
        Workspace $workspace,
        ActivityLogger $logger
    ): RedirectResponse {
        Gate::authorize('manageCredentials', $workspace);

        $credential = WorkspaceCredential::create([
            ...$request->validated(),
            'workspace_id' => $workspace->id,
            'created_by' => $request->user()->id,
            'updated_by' => $request->user()->id,
        ]);

        $logger->log(
            $workspace->id,
            null,
            null,
            $request->user(),
            'credential_created',
            "Added workspace credential \"{$credential->title}\" ({$credential->category}).",
            ['credential_id' => $credential->id, 'category' => $credential->category]
        );

        return back()->with('success', "Credential \"{$credential->title}\" added.");
    }

    public function update(
        WorkspaceCredentialRequest $request,
        Workspace $workspace,
        WorkspaceCredential $credential,
        ActivityLogger $logger
    ): RedirectResponse {
        Gate::authorize('manageCredentials', $workspace);
        abort_if($credential->workspace_id !== $workspace->id, 404);

        $credential->update([
            ...$request->validated(),
            'updated_by' => $request->user()->id,
        ]);

        $logger->log(
            $workspace->id,
            null,
            null,
            $request->user(),
            'credential_updated',
            "Updated workspace credential \"{$credential->title}\".",
            ['credential_id' => $credential->id, 'category' => $credential->category]
        );

        return back()->with('success', 'Credential updated.');
    }

    public function destroy(
        Request $request,
        Workspace $workspace,
        WorkspaceCredential $credential,
        ActivityLogger $logger
    ): RedirectResponse {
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

        return back()->with('success', 'Credential deleted.');
    }
}
