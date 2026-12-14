<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectTemplate;
use App\Models\Tag;
use App\Models\Task;
use App\Models\TaskComment;
use App\Models\TaskList;
use App\Models\User;
use App\Notifications\TaskNotification;
use App\Services\ActivityLogger;
use App\Services\WorkspaceService;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(WorkspaceService $workspaceService, ActivityLogger $logger): void
    {
        $owner = User::firstOrCreate(
            ['email' => 'admin@taskflow.local'],
            [
                'name' => 'Alex Rivera',
                'username' => 'admin',
                'password' => 'password',
                'role' => 'admin',
            ]
        );

        $sarah = User::firstOrCreate(
            ['email' => 'sarah@taskflow.local'],
            [
                'name' => 'Sarah Chen',
                'username' => 'sarah',
                'password' => 'password',
                'role' => 'user',
            ]
        );

        $mark = User::firstOrCreate(
            ['email' => 'mark@taskflow.local'],
            [
                'name' => 'Mark Johnson',
                'username' => 'mark',
                'password' => 'password',
                'role' => 'user',
            ]
        );

        $peter = User::firstOrCreate(
            ['email' => 'peter@taskflow.local'],
            [
                'name' => 'Peter Parker',
                'username' => 'peter',
                'password' => 'password',
                'role' => 'user',
            ]
        );

        if ($owner->workspaces()->exists()) {
            return;
        }

        // Primary Workspace: Acme Product Studio
        $acme = $workspaceService->createWorkspace($owner, [
            'name' => 'Acme Product Studio',
            'description' => 'Main product engineering, mobile, and marketing workspace.',
        ]);
        $workspaceService->addMember($acme, $sarah, 'Manager');
        $workspaceService->addMember($acme, $mark, 'Member');
        $workspaceService->addMember($acme, $peter, 'Viewer');

        // Secondary Workspace (for isolation testing & switching)
        $personal = $workspaceService->createWorkspace($owner, [
            'name' => 'Personal Sandbox',
            'description' => 'Private personal workspace.',
        ]);
        $owner->update(['current_workspace_id' => $acme->id]);

        $statuses = $acme->statuses()->get()->keyBy('slug');

        $tagFrontend = Tag::create(['workspace_id' => $acme->id, 'name' => 'Frontend', 'color' => '#465fff']);
        $tagBackend = Tag::create(['workspace_id' => $acme->id, 'name' => 'Backend', 'color' => '#10b981']);
        $tagBug = Tag::create(['workspace_id' => $acme->id, 'name' => 'Bug', 'color' => '#ef4444']);
        $tagDesign = Tag::create(['workspace_id' => $acme->id, 'name' => 'Design', 'color' => '#f59e0b']);

        // Project Template
        ProjectTemplate::create([
            'workspace_id' => $acme->id,
            'created_by' => $owner->id,
            'name' => 'Software Sprint',
            'description' => 'Standard engineering workflow with Backlog, Development, QA, and Release.',
            'color' => '#465fff',
            'default_lists' => ['Backlog', 'Development', 'QA & Testing', 'Deployment'],
        ]);

        // Project 1: Website Development
        $webProject = Project::create([
            'workspace_id' => $acme->id,
            'owner_id' => $owner->id,
            'name' => 'Website Development',
            'description' => 'Marketing site & customer portal rebuild in React and Laravel.',
            'color' => '#465fff',
            'status' => 'active',
            'start_date' => now()->subDays(10),
            'due_date' => now()->addDays(20),
        ]);
        ProjectMember::create(['project_id' => $webProject->id, 'user_id' => $owner->id, 'role' => 'admin']);
        ProjectMember::create(['project_id' => $webProject->id, 'user_id' => $sarah->id, 'role' => 'manager']);
        ProjectMember::create(['project_id' => $webProject->id, 'user_id' => $mark->id, 'role' => 'member']);

        $webDev = TaskList::create(['workspace_id' => $acme->id, 'project_id' => $webProject->id, 'name' => 'Development', 'position' => 0]);
        $webBugs = TaskList::create(['workspace_id' => $acme->id, 'project_id' => $webProject->id, 'name' => 'Bug Fixes', 'position' => 1]);
        $webDeploy = TaskList::create(['workspace_id' => $acme->id, 'project_id' => $webProject->id, 'name' => 'Deployment', 'position' => 2]);

        // Project 2: Mobile Application
        $mobileProject = Project::create([
            'workspace_id' => $acme->id,
            'owner_id' => $sarah->id,
            'name' => 'Mobile Application',
            'description' => 'iOS and Android companion app.',
            'color' => '#10b981',
            'status' => 'active',
            'start_date' => now()->subDays(5),
            'due_date' => now()->addDays(35),
        ]);
        ProjectMember::create(['project_id' => $mobileProject->id, 'user_id' => $sarah->id, 'role' => 'admin']);
        ProjectMember::create(['project_id' => $mobileProject->id, 'user_id' => $mark->id, 'role' => 'viewer']);

        $mobDesign = TaskList::create(['workspace_id' => $acme->id, 'project_id' => $mobileProject->id, 'name' => 'UI/UX Design', 'position' => 0]);
        $mobDev = TaskList::create(['workspace_id' => $acme->id, 'project_id' => $mobileProject->id, 'name' => 'Development', 'position' => 1]);

        // Seed Tasks
        $t1 = Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDev->id,
            'status_id' => $statuses['in-progress']->id,
            'creator_id' => $owner->id,
            'title' => 'Implement workspace RBAC & policy enforcement',
            'description' => 'Ensure every project and task endpoint enforces workspace isolation and role permissions.',
            'priority' => 'urgent',
            'due_date' => now()->addDays(2),
            'estimated_minutes' => 240,
            'position' => 0,
        ]);
        $t1->assignees()->sync([$owner->id, $sarah->id]);
        $t1->tags()->sync([$tagBackend->id]);

        Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDev->id,
            'parent_id' => $t1->id,
            'status_id' => $statuses['done']->id,
            'creator_id' => $owner->id,
            'title' => 'Seed default workspace roles',
            'priority' => 'normal',
            'completed_at' => now()->subDay(),
            'position' => 0,
        ]);

        Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDev->id,
            'parent_id' => $t1->id,
            'status_id' => $statuses['in-progress']->id,
            'creator_id' => $owner->id,
            'title' => 'Add project-level permission overrides',
            'priority' => 'high',
            'position' => 1,
        ]);

        $t2 = Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webBugs->id,
            'status_id' => $statuses['to-do']->id,
            'creator_id' => $sarah->id,
            'title' => 'Fix Kanban card focus ring in dark mode',
            'description' => 'Update Tailwind dark mode border classes on draggable cards.',
            'priority' => 'high',
            'due_date' => now()->subDay(),
            'position' => 0,
        ]);
        $t2->assignees()->sync([$mark->id]);
        $t2->tags()->sync([$tagFrontend->id, $tagBug->id]);

        $t3 = Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDeploy->id,
            'status_id' => $statuses['in-review']->id,
            'creator_id' => $owner->id,
            'title' => 'Configure production queue worker & cron',
            'priority' => 'normal',
            'due_date' => now(),
            'position' => 0,
        ]);
        $t3->assignees()->sync([$owner->id]);

        $t4 = Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDev->id,
            'status_id' => $statuses['done']->id,
            'creator_id' => $owner->id,
            'title' => 'Design database schema & migrations',
            'priority' => 'high',
            'due_date' => now()->subDays(3),
            'completed_at' => now()->subDays(2),
            'position' => 1,
        ]);
        $t4->assignees()->sync([$owner->id]);
        $t4->tags()->sync([$tagBackend->id]);

        $t5 = Task::create([
            'workspace_id' => $acme->id,
            'project_id' => $mobileProject->id,
            'task_list_id' => $mobDesign->id,
            'status_id' => $statuses['blocked']->id,
            'creator_id' => $sarah->id,
            'title' => 'Finalize mobile navigation wireframes',
            'priority' => 'low',
            'due_date' => now()->addDays(5),
            'position' => 0,
        ]);
        $t5->assignees()->sync([$sarah->id]);
        $t5->tags()->sync([$tagDesign->id]);

        TaskComment::create([
            'task_id' => $t1->id,
            'user_id' => $sarah->id,
            'body' => '@admin Policies look great! Ready for review on the project override logic.',
            'mentions' => [$owner->id],
        ]);

        $logger->logTask($t1, $owner, 'task_created', 'Created task "Implement workspace RBAC & policy enforcement"');
        $logger->logTask($t4, $owner, 'status_changed', 'Marked "Design database schema & migrations" as Done');

        $owner->notify(new TaskNotification('mentioned', $t1, $sarah, 'Sarah Chen mentioned you on "Implement workspace RBAC & policy enforcement"'));
    }
}
