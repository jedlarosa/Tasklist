<?php

use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\Task;
use App\Models\TaskList;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use App\Services\WorkspaceService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
});

test('user can register, receive a default workspace, verify email, and log out', function () {
    Notification::fake();

    $this->post('/register', [
        'name' => 'Jane Doe',
        'username' => 'janedoe',
        'email' => 'jane@example.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
        'workspace_name' => 'Jane Team',
    ])->assertRedirect('/email/verify');

    $this->assertAuthenticated();
    $user = User::where('email', 'jane@example.com')->firstOrFail();
    expect($user->currentWorkspace->name)->toBe('Jane Team');
    Notification::assertSentTo($user, VerifyEmail::class);

    $verifyUrl = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
        'id' => $user->id,
        'hash' => sha1($user->email),
    ]);

    $this->actingAs($user)->get($verifyUrl)->assertRedirect('/dashboard');
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();

    $this->post('/logout')->assertRedirect('/');
    $this->assertGuest();
});

test('user can reset password with a valid token', function () {
    $user = User::factory()->create(['email' => 'reset@example.com']);
    $token = Password::createToken($user);

    $this->post('/reset-password', [
        'token' => $token,
        'email' => 'reset@example.com',
        'password' => 'newpassword123',
        'password_confirmation' => 'newpassword123',
    ])->assertRedirect('/');

    $this->post('/login', [
        'username' => 'reset@example.com',
        'password' => 'newpassword123',
    ])->assertRedirect('/dashboard');
});

test('workspace isolation blocks cross-workspace project and task access', function () {
    $wsService = app(WorkspaceService::class);
    $alice = User::factory()->create();
    $bob = User::factory()->create();

    $wsAlice = $wsService->createWorkspace($alice, ['name' => 'Alice WS']);
    $wsBob = $wsService->createWorkspace($bob, ['name' => 'Bob WS']);

    $aliceProject = Project::create([
        'workspace_id' => $wsAlice->id,
        'owner_id' => $alice->id,
        'name' => 'Secret Project',
    ]);
    $aliceList = TaskList::create([
        'workspace_id' => $wsAlice->id,
        'project_id' => $aliceProject->id,
        'name' => 'Dev',
    ]);
    $status = $wsAlice->statuses()->first();
    $aliceTask = Task::create([
        'workspace_id' => $wsAlice->id,
        'project_id' => $aliceProject->id,
        'task_list_id' => $aliceList->id,
        'status_id' => $status->id,
        'creator_id' => $alice->id,
        'title' => 'Secret Task',
    ]);

    $this->actingAs($bob)->get("/projects/{$aliceProject->id}")->assertForbidden();
    $this->actingAs($bob)->getJson("/api/tasks/{$aliceTask->id}")->assertForbidden();
    $this->actingAs($bob)->putJson("/api/tasks/{$aliceTask->id}", ['title' => 'Hacked'])->assertForbidden();
});

test('project-level roles and viewer restrictions are enforced by backend', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create();
    $viewer = User::factory()->create();

    $ws = $wsService->createWorkspace($owner, ['name' => 'Team WS']);
    $wsService->addMember($ws, $viewer, 'Viewer');
    $viewer->update(['current_workspace_id' => $ws->id]);

    $project = Project::create([
        'workspace_id' => $ws->id,
        'owner_id' => $owner->id,
        'name' => 'Website',
    ]);
    ProjectMember::create(['project_id' => $project->id, 'user_id' => $viewer->id, 'role' => 'viewer']);
    $list = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'Development']);

    // Viewer can view project, but cannot create tasks or lists
    $this->actingAs($viewer)->get("/projects/{$project->id}")->assertOk();
    $this->actingAs($viewer)->postJson('/api/tasks', [
        'task_list_id' => $list->id,
        'title' => 'Unauthorized Task',
    ])->assertForbidden();
});

test('custom workspace roles can be created and assigned', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create();
    $qa = User::factory()->create();
    $ws = $wsService->createWorkspace($owner, ['name' => 'Custom Role WS']);
    $wsService->addMember($ws, $qa, 'Member');

    $this->actingAs($owner)->post("/workspaces/{$ws->id}/roles", [
        'name' => 'QA Lead',
        'permissions' => ['view_workspace', 'view_projects', 'view_tasks', 'view_reports'],
    ])->assertSessionHas('success');

    $this->actingAs($owner)->put("/workspaces/{$ws->id}/members/{$qa->id}", [
        'role_name' => 'QA Lead',
    ])->assertSessionHas('success');

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $ws->id,
        'user_id' => $qa->id,
        'role_name' => 'QA Lead',
    ]);
});

test('task CRUD, subtasks, assignments, comments, attachments, kanban reorder, and saved views work', function () {
    Storage::fake('local');
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['username' => 'owneruser']);
    $teammate = User::factory()->create(['username' => 'teammate']);
    $ws = $wsService->createWorkspace($owner, ['name' => 'Eng WS']);
    $wsService->addMember($ws, $teammate, 'Member');

    $project = Project::create(['workspace_id' => $ws->id, 'owner_id' => $owner->id, 'name' => 'Portal']);
    $list = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'Sprint 1']);
    $todo = $ws->statuses()->where('slug', 'to-do')->first();
    $done = $ws->statuses()->where('slug', 'done')->first();

    // Create task via API
    $createRes = $this->actingAs($owner)->postJson('/api/tasks', [
        'task_list_id' => $list->id,
        'status_id' => $todo->id,
        'title' => 'Build Kanban',
        'priority' => 'high',
        'assignee_ids' => [$teammate->id],
    ])->assertCreated();

    $taskId = $createRes->json('data.id');
    expect($teammate->fresh()->unreadNotifications()->count())->toBe(1);

    // Add subtask
    $this->actingAs($owner)->postJson("/api/tasks/{$taskId}/subtasks", [
        'title' => 'Write DnD handler',
    ])->assertCreated();

    // Add comment with @mention
    $this->actingAs($owner)->postJson("/api/tasks/{$taskId}/comments", [
        'body' => 'Check this @teammate',
    ])->assertCreated();
    expect($teammate->fresh()->unreadNotifications()->count())->toBe(2);

    // Upload attachment
    $attRes = $this->actingAs($owner)->postJson("/api/tasks/{$taskId}/attachments", [
        'file' => UploadedFile::fake()->create('spec.pdf', 100),
    ])->assertCreated();
    $this->assertDatabaseHas('task_attachments', ['id' => $attRes->json('data.id')]);

    // Kanban reorder & status change to Done
    $this->actingAs($owner)->postJson('/api/tasks/reorder', [
        'status_id' => $done->id,
        'ordered_ids' => [$taskId],
    ])->assertOk();

    $task = Task::findOrFail($taskId);
    expect($task->status_id)->toBe($done->id);
    expect($task->completed_at)->not->toBeNull();

    // Saved view
    $this->actingAs($owner)->postJson('/api/saved-views', [
        'name' => 'High Priority',
        'project_id' => $project->id,
        'view_type' => 'list',
        'filters' => ['priority' => 'high'],
    ])->assertCreated();

    // List filtering API
    $this->actingAs($owner)->getJson('/api/tasks?priority=high')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    // Dashboard & Calendar Inertia pages render
    $this->actingAs($owner)->get('/dashboard')->assertOk()->assertInertia(fn (Assert $p) => $p
        ->component('Dashboard')
        ->has('sidebar.projects')
        ->has('workspaceMembers')
    );
    $this->actingAs($owner)->get('/tasks')->assertOk()->assertInertia(fn (Assert $p) => $p
        ->component('Tasks/Index')
        ->has('tasks.0.assignees')
        ->has('tasks.0.subtasks')
    );
    $this->actingAs($owner)->get('/my-tasks')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Tasks/Index'));
    $this->actingAs($owner)->get('/projects')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Projects/Index'));
    $this->actingAs($owner)->get("/projects/{$project->id}")->assertOk()->assertInertia(fn (Assert $p) => $p->component('Projects/Show'));
    $this->actingAs($owner)->get('/calendar')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Calendar/Index'));
    $this->actingAs($owner)->get('/inbox')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Inbox/Index'));
    $this->actingAs($owner)->get('/settings/workspace')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Settings/Workspace'));
    $this->actingAs($owner)->get('/profile')->assertOk()->assertInertia(fn (Assert $p) => $p->component('Profile/Edit'));
});

test('workspace invitation sends email and routes new teammates to register', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create();
    $ws = $wsService->createWorkspace($owner, ['name' => 'Invite WS']);

    Mail::shouldReceive('raw')->twice();

    $this->actingAs($owner)->post("/workspaces/{$ws->id}/invite", [
        'email' => 'newbie@cyberwrath.tech',
        'role_name' => 'Member',
    ])->assertSessionHas('success');

    $invitation = WorkspaceInvitation::where('email', 'newbie@cyberwrath.tech')->firstOrFail();

    $this->post("/workspaces/{$ws->id}/invitations/{$invitation->id}/resend")
        ->assertSessionHas('success');

    // Guest clicking invite link goes straight to registration with token
    $this->post('/logout');
    $this->get("/invitations/{$invitation->token}/accept")
        ->assertRedirect("/register?invitation={$invitation->token}");

    // Resend works while authenticated and cancel deletes the invitation
    $this->actingAs($owner)->delete("/workspaces/{$ws->id}/invitations/{$invitation->id}")
        ->assertSessionHas('success');
    $this->assertDatabaseMissing('workspace_invitations', ['id' => $invitation->id]);
});

test('sanctum mobile api supports login, workspace switching, and mine filter', function () {
    $wsService = app(WorkspaceService::class);
    $user = User::factory()->create([
        'email' => 'mobile@cyberwrath.tech',
        'password' => 'password123',
    ]);
    $ws1 = $wsService->createWorkspace($user, ['name' => 'WS One']);
    $ws2 = $wsService->createWorkspace($user, ['name' => 'WS Two']);

    $loginRes = $this->postJson('/api/auth/login', [
        'username' => 'mobile@cyberwrath.tech',
        'password' => 'password123',
    ])->assertOk()
        ->assertJsonPath('current_workspace.id', $ws1->id)
        ->assertJsonCount(2, 'workspaces');

    $token = $loginRes->json('token');
    expect($token)->not->toBeEmpty();

    // Switch workspace with Bearer token
    $this->withToken($token)
        ->postJson("/api/workspaces/{$ws2->id}/switch")
        ->assertOk()
        ->assertJsonPath('data.id', $ws2->id);

    $this->withToken($token)
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('current_workspace.id', $ws2->id);

    $this->withToken($token)
        ->getJson('/api/tasks?mine=1')
        ->assertOk();
});

test('workspace management crud and status updates work across web and api', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create([
        'email' => 'ws-owner@cyberwrath.tech',
        'password' => 'password123',
    ]);
    $ws1 = $wsService->createWorkspace($owner, ['name' => 'Alpha Ops', 'status' => 'active']);

    // Web Inertia /workspaces page lists workspace and status
    $this->actingAs($owner)
        ->get('/workspaces')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Workspaces/Index')
            ->has('workspaces', 1)
            ->where('workspaces.0.status', 'active')
        );

    // Web create workspace with on_hold status
    $this->actingAs($owner)
        ->post('/workspaces', [
            'name' => 'Client Sandbox',
            'description' => 'Paused environment',
            'status' => 'on_hold',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('workspaces', [
        'name' => 'Client Sandbox',
        'status' => 'on_hold',
    ]);

    $created = Workspace::where('name', 'Client Sandbox')->firstOrFail();

    // Web update status to archived
    $this->actingAs($owner)
        ->put("/workspaces/{$created->id}", [
            'name' => 'Client Sandbox Archived',
            'description' => 'Done',
            'status' => 'archived',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('workspaces', [
        'id' => $created->id,
        'name' => 'Client Sandbox Archived',
        'status' => 'archived',
    ]);

    // API workspace CRUD with Sanctum token
    $loginRes = $this->postJson('/api/auth/login', [
        'username' => 'ws-owner@cyberwrath.tech',
        'password' => 'password123',
    ])->assertOk();

    $token = $loginRes->json('token');

    $this->withToken($token)
        ->getJson('/api/workspaces')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonFragment(['name' => 'Alpha Ops', 'status' => 'active']);

    $apiCreate = $this->withToken($token)
        ->postJson('/api/workspaces', [
            'name' => 'API Created Space',
            'status' => 'on_hold',
        ])
        ->assertCreated()
        ->assertJsonPath('data.status', 'on_hold');

    $apiWsId = $apiCreate->json('data.id');

    $this->withToken($token)
        ->putJson("/api/workspaces/{$apiWsId}", [
            'status' => 'active',
        ])
        ->assertOk()
        ->assertJsonPath('data.status', 'active');

    $this->withToken($token)
        ->deleteJson("/api/workspaces/{$apiWsId}")
        ->assertOk();

    $this->assertDatabaseMissing('workspaces', ['id' => $apiWsId]);

    // Owner deletes web-created archived workspace and falls back cleanly
    $this->actingAs($owner)
        ->delete("/workspaces/{$created->id}")
        ->assertRedirect('/workspaces');

    $this->assertDatabaseMissing('workspaces', ['id' => $created->id]);
});
