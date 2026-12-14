<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProjectResource;
use App\Http\Resources\TaskListResource;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\TaskList;
use App\Models\User;
use App\Models\WorkspaceMember;
use App\Services\PermissionService;
use App\Support\WorkspaceContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ProjectController extends Controller
{
    public function index(Request $request, PermissionService $permissionService): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        if (! $workspace) {
            return response()->json(['data' => []]);
        }

        $accessibleIds = $permissionService->accessibleProjectIds($user, $workspace->id);

        $projects = Project::with(['owner:id,name,username,profile_picture', 'lists'])
            ->withCount([
                'tasks as tasks_count' => fn ($q) => $q->whereNull('parent_id'),
                'tasks as completed_tasks_count' => fn ($q) => $q->whereNull('parent_id')->whereNotNull('completed_at'),
            ])
            ->where('workspace_id', $workspace->id)
            ->whereIn('id', $accessibleIds)
            ->latest()
            ->get();

        return response()->json(['data' => ProjectResource::collection($projects)]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $workspace = WorkspaceContext::resolve($user);
        abort_if(! $workspace, 404);
        Gate::authorize('create', [Project::class, $workspace]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'color' => ['nullable', 'string', 'max:20'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
        ]);

        $project = DB::transaction(function () use ($validated, $workspace, $user) {
            $project = Project::create([
                'workspace_id' => $workspace->id,
                'owner_id' => $user->id,
                ...$validated,
            ]);

            ProjectMember::create([
                'project_id' => $project->id,
                'user_id' => $user->id,
                'role' => 'admin',
            ]);

            TaskList::create([
                'workspace_id' => $workspace->id,
                'project_id' => $project->id,
                'name' => 'General',
                'position' => 0,
            ]);

            return $project;
        });

        return response()->json(['data' => new ProjectResource($project->load('lists'))], 201);
    }

    public function show(Project $project): JsonResponse
    {
        Gate::authorize('view', $project);
        $project->load(['owner:id,name,username,profile_picture', 'lists', 'members']);

        return response()->json(['data' => new ProjectResource($project)]);
    }

    public function update(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('update', $project);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'color' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:active,on_hold,completed,archived'],
            'start_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'is_archived' => ['boolean'],
        ]);

        $project->update($validated);

        return response()->json(['data' => new ProjectResource($project)]);
    }

    public function destroy(Project $project): JsonResponse
    {
        Gate::authorize('delete', $project);
        $project->delete();

        return response()->json(['message' => 'Project deleted.']);
    }

    public function members(Project $project): JsonResponse
    {
        Gate::authorize('view', $project);

        return response()->json(['data' => (new ProjectResource($project->load('members')))->resolve()['members']]);
    }

    public function addMember(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('manageMembers', $project);

        $validated = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'role' => ['required', 'in:admin,manager,member,viewer'],
            'permission_overrides' => ['nullable', 'array'],
        ]);

        $isWorkspaceMember = WorkspaceMember::where('workspace_id', $project->workspace_id)
            ->where('user_id', $validated['user_id'])
            ->exists();

        if (! $isWorkspaceMember) {
            return response()->json(['message' => 'User must belong to the workspace first.'], 422);
        }

        $member = ProjectMember::updateOrCreate(
            ['project_id' => $project->id, 'user_id' => $validated['user_id']],
            [
                'role' => $validated['role'],
                'permission_overrides' => $validated['permission_overrides'] ?? null,
            ]
        );

        return response()->json(['data' => $member], 201);
    }

    public function removeMember(Project $project, User $user): JsonResponse
    {
        Gate::authorize('manageMembers', $project);
        ProjectMember::where('project_id', $project->id)->where('user_id', $user->id)->delete();

        return response()->json(['message' => 'Member removed.']);
    }

    public function lists(Project $project): JsonResponse
    {
        Gate::authorize('view', $project);

        $lists = $project->lists()
            ->withCount([
                'tasks as tasks_count' => fn ($t) => $t->whereNull('parent_id'),
                'tasks as completed_tasks_count' => fn ($t) => $t->whereNull('parent_id')->whereNotNull('completed_at'),
            ])
            ->get();

        return response()->json(['data' => TaskListResource::collection($lists)]);
    }

    public function storeList(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('create', [TaskList::class, $project]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $maxPos = $project->lists()->max('position') ?? -1;

        $list = $project->lists()->create([
            'workspace_id' => $project->workspace_id,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'color' => $validated['color'] ?? null,
            'position' => $maxPos + 1,
        ]);

        return response()->json(['data' => new TaskListResource($list)], 201);
    }
}
