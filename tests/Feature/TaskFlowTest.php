<?php

use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\Task;
use App\Models\TaskAttachment;
use App\Models\TaskList;
use App\Models\TaskTimeEntry;
use App\Models\TaskTimeScreenshot;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceCredential;
use App\Models\WorkspaceInvitation;
use App\Notifications\TaskNotification;
use App\Services\WorkspaceService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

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
    expect($teammate->fresh()->unreadNotifications()->count())->toBe(3);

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

test('workspace credentials vault encrypts secrets and enforces rbac and workspace isolation', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['email' => 'cred-owner@cyberwrath.tech', 'password' => 'password123']);
    $member = User::factory()->create();
    $viewer = User::factory()->create();
    $outsider = User::factory()->create();

    $wsA = $wsService->createWorkspace($owner, ['name' => 'Client A']);
    $wsB = $wsService->createWorkspace($outsider, ['name' => 'Client B']);

    $wsService->addMember($wsA, $member, 'Member');
    $wsService->addMember($wsA, $viewer, 'Viewer');

    // Owner saves WordPress credential on Web
    $this->actingAs($owner)
        ->post("/workspaces/{$wsA->id}/credentials", [
            'title' => 'WordPress Admin Prod',
            'category' => 'wordpress',
            'environment' => 'production',
            'url' => 'https://clienta.com/wp-admin',
            'username' => 'wpadmin',
            'secret' => 'SuperSecretWP!99',
            'notes' => 'WP prefix: wp_ca_',
        ])
        ->assertRedirect();

    $cred = WorkspaceCredential::where('workspace_id', $wsA->id)->firstOrFail();

    // Encrypted at rest in DB raw columns
    $rawRow = DB::table('workspace_credentials')->where('id', $cred->id)->first();
    expect($rawRow->secret)->not->toBe('SuperSecretWP!99');
    expect($rawRow->notes)->not->toBe('WP prefix: wp_ca_');
    expect($cred->secret)->toBe('SuperSecretWP!99');
    expect($cred->notes)->toBe('WP prefix: wp_ca_');

    // Member can view but cannot create/update/delete
    $this->actingAs($member)
        ->get("/workspaces/{$wsA->id}/credentials")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Workspaces/Credentials')
            ->has('credentials', 1)
            ->where('canManage', false)
        );

    $this->actingAs($member)
        ->post("/workspaces/{$wsA->id}/credentials", [
            'title' => 'Member Attempt',
            'category' => 'server',
            'environment' => 'production',
        ])
        ->assertForbidden();

    // Viewer cannot view or manage credentials
    $this->actingAs($viewer)
        ->get("/workspaces/{$wsA->id}/credentials")
        ->assertForbidden();

    // Outsider cannot access Workspace A credentials
    $this->actingAs($outsider)
        ->get("/workspaces/{$wsA->id}/credentials")
        ->assertForbidden();

    // Cross-workspace model mismatch returns 404 even for WsB owner
    $credB = WorkspaceCredential::create([
        'workspace_id' => $wsB->id,
        'created_by' => $outsider->id,
        'title' => 'VPS B',
        'category' => 'server',
        'environment' => 'production',
        'secret' => 'rootpass',
    ]);

    $this->actingAs($owner)
        ->delete("/workspaces/{$wsA->id}/credentials/{$credB->id}")
        ->assertNotFound();

    // Sanctum API supports listing, creating, updating, and deleting workspace credentials
    $token = $this->postJson('/api/auth/login', [
        'username' => 'cred-owner@cyberwrath.tech',
        'password' => 'password123',
    ])->assertOk()->json('token');

    $this->withToken($token)
        ->getJson("/api/workspaces/{$wsA->id}/credentials")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.secret', 'SuperSecretWP!99')
        ->assertJsonPath('can_manage', true);

    $apiCreated = $this->withToken($token)
        ->postJson("/api/workspaces/{$wsA->id}/credentials", [
            'title' => 'Ubuntu VPS Root',
            'category' => 'server',
            'environment' => 'production',
            'url' => 'ssh root@203.0.113.10',
            'username' => 'root',
            'secret' => 'SshPass!2026',
            'notes' => 'Port 2222',
        ])
        ->assertCreated()
        ->assertJsonPath('data.category', 'server');

    $apiCredId = $apiCreated->json('data.id');

    $this->withToken($token)
        ->putJson("/api/workspaces/{$wsA->id}/credentials/{$apiCredId}", [
            'title' => 'Ubuntu VPS Production',
            'category' => 'server',
            'environment' => 'production',
            'url' => 'ssh root@203.0.113.10 -p 2222',
            'username' => 'root',
            'secret' => 'SshPassRotated!2026',
            'notes' => 'Rotated key',
        ])
        ->assertOk()
        ->assertJsonPath('data.secret', 'SshPassRotated!2026');

    $this->withToken($token)
        ->deleteJson("/api/workspaces/{$wsA->id}/credentials/{$apiCredId}")
        ->assertOk();

    $this->assertDatabaseMissing('workspace_credentials', ['id' => $apiCredId]);
});

test('task time tracking supports manual entries, single-active timer, desktop screenshots, and authorization', function () {
    Storage::fake('local');

    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['email' => 'timer-owner@cyberwrath.tech', 'password' => 'password123']);
    $viewer = User::factory()->create();
    $outsider = User::factory()->create();

    $ws = $wsService->createWorkspace($owner, ['name' => 'Tracker Studio']);
    $wsOther = $wsService->createWorkspace($outsider, ['name' => 'Other Studio']);
    $wsService->addMember($ws, $viewer, 'Viewer');

    $project = Project::create([
        'workspace_id' => $ws->id,
        'owner_id' => $owner->id,
        'name' => 'Tracker Project',
    ]);
    ProjectMember::create([
        'project_id' => $project->id,
        'user_id' => $viewer->id,
        'role' => 'viewer',
    ]);

    $list = TaskList::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'name' => 'Backlog',
    ]);
    $status = $ws->statuses()->first();

    $taskA = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'Build Tracker UI',
    ]);

    $taskB = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'Deploy Electron App',
    ]);

    $token = $owner->createToken('owner-test')->plainTextToken;
    $viewerToken = $viewer->createToken('viewer-test')->plainTextToken;
    $outsiderToken = $outsider->createToken('outsider-test')->plainTextToken;

    $asToken = function (string $t) {
        Auth::forgetGuards();

        return $this->withToken($t);
    };

    // Viewer cannot log manual time or start a timer
    $asToken($viewerToken)
        ->postJson("/api/tasks/{$taskA->id}/time-entries/manual", ['duration_minutes' => 30])
        ->assertForbidden();

    $asToken($viewerToken)
        ->postJson("/api/tasks/{$taskA->id}/time-entries/start")
        ->assertForbidden();

    // Outsider cannot view task screenshots or log time
    $asToken($outsiderToken)
        ->postJson("/api/tasks/{$taskA->id}/time-entries/start")
        ->assertForbidden();

    // Log manual time as Owner (45 minutes)
    $asToken($token)
        ->postJson("/api/tasks/{$taskA->id}/time-entries/manual", [
            'duration_minutes' => 45,
            'note' => 'Database migration design',
        ])
        ->assertCreated()
        ->assertJsonPath('data.mode', 'manual')
        ->assertJsonPath('task_actual_minutes', 45);

    expect($taskA->fresh()->actual_minutes)->toBe(45);

    // Start live timer on Task A via Sanctum token
    $startA = $asToken($token)
        ->postJson("/api/tasks/{$taskA->id}/time-entries/start", ['note' => 'Coding live'])
        ->assertCreated()
        ->assertJsonPath('data.is_running', true);

    $entryAId = $startA->json('data.id');

    $asToken($token)
        ->getJson('/api/time-tracker/active')
        ->assertOk()
        ->assertJsonPath('data.id', $entryAId);

    // Capture a valid 1x1 PNG desktop screenshot onto active timer entry
    $tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    $shotRes = $asToken($token)
        ->postJson("/api/time-entries/{$entryAId}/screenshots", [
            'image_base64' => $tinyPngBase64,
            'capture_source' => 'electron-desktop',
        ])
        ->assertCreated()
        ->assertJsonPath('data.capture_source', 'electron-desktop');

    $shotId = $shotRes->json('data.id');
    $shot = TaskTimeScreenshot::findOrFail($shotId);
    Storage::disk('local')->assertExists($shot->file_path);

    // Authorized member/owner can view screenshot binary, outsider is forbidden
    $asToken($token)
        ->get("/api/time-screenshots/{$shotId}/image")
        ->assertOk();

    $asToken($outsiderToken)
        ->get("/api/time-screenshots/{$shotId}/image")
        ->assertForbidden();

    // Starting a new timer on Task B automatically stops running timer on Task A
    $startB = $asToken($token)
        ->postJson("/api/tasks/{$taskB->id}/time-entries/start")
        ->assertCreated()
        ->assertJsonPath('stopped_previous_entry_id', $entryAId);

    expect(TaskTimeEntry::findOrFail($entryAId)->is_running)->toBeFalse();
    $entryBId = $startB->json('data.id');

    // Stop Task B timer explicitly
    $asToken($token)
        ->postJson("/api/time-entries/{$entryBId}/stop")
        ->assertOk()
        ->assertJsonPath('data.is_running', false);

    $asToken($token)
        ->getJson('/api/time-tracker/active')
        ->assertOk()
        ->assertJsonPath('data', null);

    // Showing Task A returns time_entries and time_screenshots
    $asToken($token)
        ->getJson("/api/tasks/{$taskA->id}")
        ->assertOk()
        ->assertJsonCount(2, 'data.time_entries')
        ->assertJsonCount(1, 'data.time_screenshots');

    // Deleting entry A deletes its stored screenshot file and recalculates actual_minutes
    $asToken($token)
        ->deleteJson("/api/time-entries/{$entryAId}")
        ->assertOk();

    Storage::disk('local')->assertMissing($shot->file_path);
    expect(TaskTimeScreenshot::find($shotId))->toBeNull();
    expect($taskA->fresh()->actual_minutes)->toBe(45);
});

test('deleting tasks, subtasks, lists, projects, or workspaces deletes screenshot and attachment files from disk', function () {
    Storage::fake('local');

    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create();
    $ws = $wsService->createWorkspace($owner, ['name' => 'Cleanup Ops']);
    $project = Project::create([
        'workspace_id' => $ws->id,
        'owner_id' => $owner->id,
        'name' => 'Cleanup Project',
    ]);
    $list = TaskList::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'name' => 'List One',
    ]);
    $status = $ws->statuses()->first();
    $token = $owner->createToken('cleanup')->plainTextToken;
    $tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    $makeShotForTask = function (Task $task) use ($token, $tinyPngBase64): string {
        $entryId = $this->withToken($token)
            ->postJson("/api/tasks/{$task->id}/time-entries/start")
            ->assertCreated()
            ->json('data.id');

        $shotId = $this->withToken($token)
            ->postJson("/api/time-entries/{$entryId}/screenshots", [
                'image_base64' => $tinyPngBase64,
                'capture_source' => 'electron-desktop',
            ])
            ->assertCreated()
            ->json('data.id');

        return TaskTimeScreenshot::findOrFail($shotId)->file_path;
    };

    // 1. Task delete cleans its screenshot, attachment, AND descendant subtask screenshots
    $parentTask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'Parent Task',
    ]);
    $subtask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'parent_id' => $parentTask->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'Child Subtask',
    ]);

    $parentShotPath = $makeShotForTask($parentTask);
    $subtaskShotPath = $makeShotForTask($subtask);

    Storage::disk('local')->put("attachments/workspace-{$ws->id}/doc.txt", 'hello');
    TaskAttachment::create([
        'task_id' => $parentTask->id,
        'user_id' => $owner->id,
        'original_name' => 'doc.txt',
        'file_path' => "attachments/workspace-{$ws->id}/doc.txt",
        'mime_type' => 'text/plain',
        'file_size' => 5,
    ]);

    Storage::disk('local')->assertExists($parentShotPath);
    Storage::disk('local')->assertExists($subtaskShotPath);
    Storage::disk('local')->assertExists("attachments/workspace-{$ws->id}/doc.txt");

    $this->withToken($token)
        ->deleteJson("/api/tasks/{$parentTask->id}")
        ->assertOk();

    Storage::disk('local')->assertMissing($parentShotPath);
    Storage::disk('local')->assertMissing($subtaskShotPath);
    Storage::disk('local')->assertMissing("attachments/workspace-{$ws->id}/doc.txt");

    // 2. Bulk delete cleans screenshot files
    $bulkTask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'Bulk Task',
    ]);
    $bulkShotPath = $makeShotForTask($bulkTask);

    $this->withToken($token)
        ->postJson('/api/tasks/bulk', [
            'task_ids' => [$bulkTask->id],
            'action' => 'delete',
        ])
        ->assertOk();

    Storage::disk('local')->assertMissing($bulkShotPath);

    // 3. List delete cleans task screenshot files
    $listTask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'List Task',
    ]);
    $listShotPath = $makeShotForTask($listTask);

    $this->withToken($token)
        ->deleteJson("/api/lists/{$list->id}")
        ->assertOk();

    Storage::disk('local')->assertMissing($listShotPath);

    // 4. Workspace delete wipes workspace screenshots & directories
    $listTwo = TaskList::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'name' => 'List Two',
    ]);
    $wsTask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $listTwo->id,
        'status_id' => $status->id,
        'creator_id' => $owner->id,
        'title' => 'Workspace Task',
    ]);
    $wsShotPath = $makeShotForTask($wsTask);

    $this->withToken($token)
        ->deleteJson("/api/workspaces/{$ws->id}")
        ->assertOk();

    Storage::disk('local')->assertMissing($wsShotPath);
});

test('sends email and database notifications on task assignment and activity', function () {
    Notification::fake();
    Storage::fake('local');

    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['username' => 'notifowner', 'name' => 'Notif Owner']);
    $assignee = User::factory()->create(['username' => 'notifassignee', 'name' => 'Notif Assignee']);
    $secondMember = User::factory()->create(['username' => 'secondmember', 'name' => 'Second Member']);
    $restrictedMember = User::factory()->create(['username' => 'restricteduser', 'name' => 'Restricted User']);
    $outsider = User::factory()->create(['username' => 'outsideruser']);

    $ws = $wsService->createWorkspace($owner, ['name' => 'Notif WS']);
    $wsService->addMember($ws, $assignee, 'Member');
    $wsService->addMember($ws, $secondMember, 'Member');
    $wsService->addMember($ws, $restrictedMember, 'Member');

    $project = Project::create(['workspace_id' => $ws->id, 'owner_id' => $owner->id, 'name' => 'Alpha']);
    ProjectMember::create(['project_id' => $project->id, 'user_id' => $assignee->id, 'role' => 'member']);
    ProjectMember::create(['project_id' => $project->id, 'user_id' => $secondMember->id, 'role' => 'member']);

    $list = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'Backlog']);
    $todo = $ws->statuses()->where('slug', 'to-do')->first();
    $done = $ws->statuses()->where('slug', 'done')->first();

    // 1. Create task assigned to $assignee -> sends both database and mail notification
    $res = $this->actingAs($owner)->postJson('/api/tasks', [
        'task_list_id' => $list->id,
        'status_id' => $todo->id,
        'title' => 'Deploy Production Server',
        'assignee_ids' => [$assignee->id],
    ])->assertCreated();

    $taskId = $res->json('data.id');

    Notification::assertSentTo($assignee, TaskNotification::class, function (TaskNotification $notification, array $channels) use ($assignee) {
        $mail = $notification->toMail($assignee);

        return $notification->eventType === 'assigned'
            && in_array('database', $channels, true)
            && in_array('mail', $channels, true)
            && str_contains($mail->subject, 'Task Assigned to You')
            && str_contains($mail->subject, 'Deploy Production Server');
    });

    // 2. Reassign to add $secondMember -> sends 'assigned' notification to $secondMember
    $this->actingAs($owner)->putJson("/api/tasks/{$taskId}/assignees", [
        'assignee_ids' => [$assignee->id, $secondMember->id],
    ])->assertOk();

    Notification::assertSentTo($secondMember, TaskNotification::class, function (TaskNotification $notification, array $channels) {
        return $notification->eventType === 'assigned'
            && in_array('database', $channels, true)
            && in_array('mail', $channels, true);
    });

    // 3. Task activity updates: status, priority, due date, subtask, comment (with unauthorized mention check), attachment
    $this->actingAs($owner)->patchJson("/api/tasks/{$taskId}/status", [
        'status_id' => $done->id,
    ])->assertOk();

    Notification::assertSentTo($assignee, TaskNotification::class, function (TaskNotification $notification, array $channels) {
        return $notification->eventType === 'completed'
            && in_array('mail', $channels, true)
            && in_array('database', $channels, true);
    });

    $this->actingAs($owner)->patchJson("/api/tasks/{$taskId}/priority", [
        'priority' => 'urgent',
    ])->assertOk();

    Notification::assertSentTo($assignee, TaskNotification::class, fn (TaskNotification $n) => $n->eventType === 'priority_changed');

    $this->actingAs($owner)->putJson("/api/tasks/{$taskId}", [
        'due_date' => now()->addDays(3)->toDateString(),
    ])->assertOk();

    Notification::assertSentTo($assignee, TaskNotification::class, fn (TaskNotification $n) => $n->eventType === 'due_date_changed');

    $this->actingAs($owner)->postJson("/api/tasks/{$taskId}/subtasks", [
        'title' => 'Verify DNS',
    ])->assertCreated();

    Notification::assertSentTo($assignee, TaskNotification::class, fn (TaskNotification $n) => $n->eventType === 'subtask_added');

    $this->actingAs($assignee)->postJson("/api/tasks/{$taskId}/comments", [
        'body' => 'Ready for final signoff @restricteduser',
    ])->assertCreated();

    // Creator ($owner) is also notified on stakeholder activity
    Notification::assertSentTo($owner, TaskNotification::class, fn (TaskNotification $n, array $channels) => $n->eventType === 'commented' && in_array('mail', $channels, true));

    // Restricted workspace member (no project access and not assigned) & outsider are never notified
    Notification::assertNotSentTo($restrictedMember, TaskNotification::class);
    Notification::assertNotSentTo($outsider, TaskNotification::class);

    $this->actingAs($owner)->postJson("/api/tasks/{$taskId}/attachments", [
        'file' => UploadedFile::fake()->create('checklist.txt', 10),
    ])->assertCreated();

    Notification::assertSentTo($assignee, TaskNotification::class, fn (TaskNotification $n) => $n->eventType === 'attachment_added');
});

test('system dashboard displays live notifications and recent task activity', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['username' => 'dashowner', 'name' => 'Dash Owner']);
    $member = User::factory()->create(['username' => 'dashmember', 'name' => 'Dash Member']);

    $ws = $wsService->createWorkspace($owner, ['name' => 'Dashboard WS']);
    $wsService->addMember($ws, $member, 'Member');

    $project = Project::create(['workspace_id' => $ws->id, 'owner_id' => $owner->id, 'name' => 'Core App']);
    ProjectMember::create(['project_id' => $project->id, 'user_id' => $member->id, 'role' => 'member']);
    $list = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'Sprint 1']);
    $inProgress = $ws->statuses()->where('slug', 'in-progress')->first();

    $taskRes = $this->actingAs($owner)->postJson('/api/tasks', [
        'task_list_id' => $list->id,
        'title' => 'Configure Email Alerts',
        'assignee_ids' => [$member->id],
    ])->assertCreated();

    $taskId = $taskRes->json('data.id');

    $this->actingAs($owner)->patchJson("/api/tasks/{$taskId}/status", [
        'status_id' => $inProgress->id,
    ])->assertOk();

    // API dashboard returns recentNotifications, unreadNotificationsCount, and recentActivity
    Auth::forgetGuards();
    $memberToken = $member->createToken('mobile')->plainTextToken;

    $dashJson = $this->withToken($memberToken)
        ->getJson('/api/dashboard')
        ->assertOk();

    expect($dashJson->json('data.unreadNotificationsCount'))->toBe(2);
    expect($dashJson->json('data.recentNotifications'))->toHaveCount(2);
    expect($dashJson->json('data.recentActivity'))->not->toBeEmpty();

    // Inertia web /dashboard receives notifications and activity
    $this->actingAs($member)
        ->withSession(['current_workspace_id' => $ws->id])
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('unreadNotificationsCount', 2)
            ->has('recentNotifications', 2)
            ->has('recentActivity')
        );

    // Mark first notification read and verify unread count drops to 1
    $firstNotifId = $dashJson->json('data.recentNotifications.0.id');
    $this->post("/inbox/{$firstNotifId}/read")->assertRedirect();

    $this->withToken($memberToken)
        ->getJson('/api/dashboard')
        ->assertOk()
        ->assertJsonPath('data.unreadNotificationsCount', 1);
});

test('saved view isolation, custom role cleanup, status fallback migration, project duplication, and list reorder work', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['username' => 'opsowner']);
    $member = User::factory()->create(['username' => 'opsmember']);
    $outsider = User::factory()->create(['username' => 'opsoutsider']);

    $ws = $wsService->createWorkspace($owner, ['name' => 'Ops WS']);
    $wsService->addMember($ws, $member, 'Member');
    $outsiderWs = $wsService->createWorkspace($outsider, ['name' => 'Outsider WS']);

    $project = Project::create(['workspace_id' => $ws->id, 'owner_id' => $owner->id, 'name' => 'Main Site']);
    $outsiderProject = Project::create(['workspace_id' => $outsiderWs->id, 'owner_id' => $outsider->id, 'name' => 'Other Site']);
    $listOne = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'List A', 'position' => 0]);
    $listTwo = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'List B', 'position' => 1]);

    // SavedView blocks cross-workspace project_id
    $this->actingAs($owner)->postJson('/api/saved-views', [
        'name' => 'Invalid View',
        'project_id' => $outsiderProject->id,
        'view_type' => 'list',
    ])->assertNotFound();

    // Valid SavedView update & delete
    $sv = $this->actingAs($owner)->postJson('/api/saved-views', [
        'name' => 'My Sprint',
        'project_id' => $project->id,
        'view_type' => 'list',
        'is_shared' => false,
    ])->assertCreated();

    $svId = $sv->json('data.id');
    $this->actingAs($member)->deleteJson("/api/saved-views/{$svId}")->assertForbidden();
    $this->actingAs($owner)->putJson("/api/saved-views/{$svId}", ['name' => 'Renamed Sprint', 'is_shared' => true])->assertOk();
    $this->actingAs($owner)->deleteJson("/api/saved-views/{$svId}")->assertOk();

    // Invalid role name rejected on invite
    $this->actingAs($owner)->post("/workspaces/{$ws->id}/invite", [
        'email' => 'nobody@example.com',
        'role_name' => 'NonExistentRole',
    ])->assertSessionHasErrors('role_name');

    // Create custom role, assign, then delete custom role -> reassigns member to Member
    $this->actingAs($owner)->post("/workspaces/{$ws->id}/roles", [
        'name' => 'Contractor',
        'permissions' => ['view_workspace', 'view_projects', 'view_tasks'],
    ])->assertSessionHas('success');

    $this->actingAs($owner)->put("/workspaces/{$ws->id}/members/{$member->id}", [
        'role_name' => 'Contractor',
    ])->assertSessionHas('success');

    $role = Role::where('workspace_id', $ws->id)->where('name', 'Contractor')->firstOrFail();
    $this->actingAs($owner)->delete("/workspaces/{$ws->id}/roles/{$role->id}")->assertSessionHas('success');

    $this->assertDatabaseHas('workspace_members', [
        'workspace_id' => $ws->id,
        'user_id' => $member->id,
        'role_name' => 'Member',
    ]);

    // Deleting a custom status migrates tasks to default status instead of null
    $this->actingAs($owner)->post("/workspaces/{$ws->id}/statuses", [
        'name' => 'Temp Staging',
        'color' => '#9333ea',
        'is_completed' => false,
    ])->assertSessionHas('success');

    $tempStatus = $ws->statuses()->where('name', 'Temp Staging')->firstOrFail();
    $defaultStatus = $ws->statuses()->where('is_default', true)->firstOrFail();

    $task = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $listOne->id,
        'status_id' => $tempStatus->id,
        'creator_id' => $owner->id,
        'title' => 'Migrate Status Task',
    ]);

    $this->actingAs($owner)->delete("/workspaces/{$ws->id}/statuses/{$tempStatus->id}")->assertSessionHas('success');
    expect($task->fresh()->status_id)->toBe($defaultStatus->id);

    // List reorder & project duplication
    $this->actingAs($owner)->post("/projects/{$project->id}/lists/reorder", [
        'list_ids' => [$listTwo->id, $listOne->id],
    ])->assertSessionHas('success');
    expect($listTwo->fresh()->position)->toBe(0);
    expect($listOne->fresh()->position)->toBe(1);

    $dupRes = $this->actingAs($owner)->post("/projects/{$project->id}/duplicate");
    $dupRes->assertRedirect();
    $this->assertDatabaseHas('projects', ['workspace_id' => $ws->id, 'name' => 'Main Site (Copy)']);
});

test('automations send deduplicated due and overdue alerts and close stale timers', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['username' => 'autoowner']);
    $assignee = User::factory()->create(['username' => 'autoassignee']);

    $ws = $wsService->createWorkspace($owner, ['name' => 'Auto WS']);
    $wsService->addMember($ws, $assignee, 'Member');

    $project = Project::create(['workspace_id' => $ws->id, 'owner_id' => $owner->id, 'name' => 'Auto Proj']);
    ProjectMember::create(['project_id' => $project->id, 'user_id' => $assignee->id, 'role' => 'member']);
    $list = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'Sprint']);
    $todo = $ws->statuses()->where('slug', 'to-do')->firstOrFail();

    $overdueTask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $todo->id,
        'creator_id' => $owner->id,
        'title' => 'Overdue Deliverable',
        'due_date' => now()->subDays(2)->toDateString(),
    ]);
    $overdueTask->assignees()->attach($assignee->id);

    $dueSoonTask = Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $todo->id,
        'creator_id' => $owner->id,
        'title' => 'Tomorrow Deliverable',
        'due_date' => now()->addDay()->toDateString(),
    ]);
    $dueSoonTask->assignees()->attach($assignee->id);

    $staleEntry = TaskTimeEntry::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_id' => $overdueTask->id,
        'user_id' => $assignee->id,
        'mode' => 'timer',
        'started_at' => now()->subHours(15),
        'duration_seconds' => 0,
        'is_running' => true,
    ]);

    $this->artisan('tasks:process-automations')->assertSuccessful();

    // Notifications created for assignee & owner without duplicates on immediate re-run
    expect($assignee->fresh()->notifications()->count())->toBe(2);
    expect($staleEntry->fresh()->is_running)->toBeFalse();
    expect($staleEntry->fresh()->duration_seconds)->toBe(12 * 3600);

    $this->artisan('tasks:process-automations')->assertSuccessful();
    expect($assignee->fresh()->notifications()->count())->toBe(2);
});

test('reports page, api endpoint, csv export, and mobile auth password reset work with permissions', function () {
    $wsService = app(WorkspaceService::class);
    $owner = User::factory()->create(['username' => 'repowner', 'email' => 'repowner@example.com']);
    $member = User::factory()->create(['username' => 'repmember', 'email' => 'repmember@example.com']);

    $ws = $wsService->createWorkspace($owner, ['name' => 'Reports WS']);
    $wsService->addMember($ws, $member, 'Member');

    $project = Project::create(['workspace_id' => $ws->id, 'owner_id' => $owner->id, 'name' => 'Analytics']);
    $list = TaskList::create(['workspace_id' => $ws->id, 'project_id' => $project->id, 'name' => 'Metrics']);
    $todo = $ws->statuses()->where('slug', 'to-do')->firstOrFail();

    Task::create([
        'workspace_id' => $ws->id,
        'project_id' => $project->id,
        'task_list_id' => $list->id,
        'status_id' => $todo->id,
        'creator_id' => $owner->id,
        'title' => '=Formula Safe Task',
        'estimated_minutes' => 90,
    ]);

    // Member role lacks view_reports and export_reports by default
    $this->actingAs($member)->withSession(['current_workspace_id' => $ws->id])->get('/reports')->assertForbidden();
    $this->actingAs($member)->withSession(['current_workspace_id' => $ws->id])->get('/reports/export')->assertForbidden();

    // Owner sees Inertia report, JSON report, and CSV export
    $this->actingAs($owner)
        ->withSession(['current_workspace_id' => $ws->id])
        ->get('/reports')
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p
            ->component('Reports/Index')
            ->where('summary.total_tasks', 1)
            ->where('canExport', true)
        );

    $this->actingAs($owner)
        ->withSession(['current_workspace_id' => $ws->id])
        ->getJson('/api/reports')
        ->assertOk()
        ->assertJsonPath('data.summary.estimated_minutes', 90);

    $csvRes = $this->actingAs($owner)
        ->withSession(['current_workspace_id' => $ws->id])
        ->get('/reports/export')
        ->assertOk();
    expect($csvRes->streamedContent())->toContain("'=Formula Safe Task");

    // Mobile/Sanctum API profile update & password reset
    Auth::forgetGuards();
    $token = $member->createToken('mobile')->plainTextToken;
    $this->withToken($token)
        ->putJson('/api/auth/profile', [
            'name' => 'Updated Member',
            'username' => 'repmember2',
            'email' => 'repmember@example.com',
        ])
        ->assertOk()
        ->assertJsonPath('user.username', 'repmember2');

    $resetToken = Password::createToken($member);
    $this->postJson('/api/auth/reset-password', [
        'token' => $resetToken,
        'email' => 'repmember@example.com',
        'password' => 'newpass1234',
        'password_confirmation' => 'newpass1234',
    ])->assertOk();

    $this->postJson('/api/auth/login', [
        'username' => 'repmember2',
        'password' => 'newpass1234',
    ])->assertOk();
});
