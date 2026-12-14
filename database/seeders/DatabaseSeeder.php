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
use App\Services\ActivityLogger;
use App\Services\WorkspaceService;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(WorkspaceService $workspaceService, ActivityLogger $logger): void
    {
        $owner = User::firstOrCreate(
            ['email' => 'jed@cyberwrath.tech'],
            [
                'name' => 'Jed La Rosa',
                'username' => 'jed',
                'password' => 'password',
                'role' => 'admin',
                'email_verified_at' => now(),
            ]
        );

        if ($owner->workspaces()->exists()) {
            return;
        }

        // Primary Workspace: CyberWrath Projects
        $workspace = $workspaceService->createWorkspace($owner, [
            'name' => 'CyberWrath Projects',
            'description' => 'Digital, Web, Mobile & AI Delivery Workspace for cyberwrath.tech.',
        ]);

        // Secondary Workspace (for workspace switching)
        $workspaceService->createWorkspace($owner, [
            'name' => 'Personal Sandbox',
            'description' => 'Private personal workspace.',
        ]);
        $owner->update(['current_workspace_id' => $workspace->id]);

        $statuses = $workspace->statuses()->get()->keyBy('slug');

        $tagFrontend = Tag::create(['workspace_id' => $workspace->id, 'name' => 'Frontend', 'color' => '#465fff']);
        $tagBackend = Tag::create(['workspace_id' => $workspace->id, 'name' => 'Backend', 'color' => '#10b981']);
        $tagBug = Tag::create(['workspace_id' => $workspace->id, 'name' => 'Bug', 'color' => '#ef4444']);
        $tagAi = Tag::create(['workspace_id' => $workspace->id, 'name' => 'AI / Automation', 'color' => '#0ea5e9']);

        ProjectTemplate::create([
            'workspace_id' => $workspace->id,
            'created_by' => $owner->id,
            'name' => 'Client Web Delivery',
            'description' => 'Standard CyberWrath agency workflow with Discovery, Design, Development, QA, and Launch.',
            'color' => '#465fff',
            'default_lists' => ['Discovery', 'Design', 'Development', 'QA & Launch'],
        ]);

        // Project 1: CyberWrath Portal
        $webProject = Project::create([
            'workspace_id' => $workspace->id,
            'owner_id' => $owner->id,
            'name' => 'CyberWrath Client Portal',
            'description' => 'Client delivery portal, task tracking, and automated reporting.',
            'color' => '#465fff',
            'status' => 'active',
            'start_date' => now()->subDays(7),
            'due_date' => now()->addDays(21),
        ]);
        ProjectMember::create(['project_id' => $webProject->id, 'user_id' => $owner->id, 'role' => 'admin']);

        $webDev = TaskList::create(['workspace_id' => $workspace->id, 'project_id' => $webProject->id, 'name' => 'Development', 'position' => 0]);
        $webBugs = TaskList::create(['workspace_id' => $workspace->id, 'project_id' => $webProject->id, 'name' => 'Bug Fixes', 'position' => 1]);
        $webDeploy = TaskList::create(['workspace_id' => $workspace->id, 'project_id' => $webProject->id, 'name' => 'Deployment', 'position' => 2]);

        // Project 2: AI Chatbot & Automation
        $aiProject = Project::create([
            'workspace_id' => $workspace->id,
            'owner_id' => $owner->id,
            'name' => 'AI Assistant Rollout',
            'description' => 'Custom AI chatbot & workflow automation integration.',
            'color' => '#0ea5e9',
            'status' => 'active',
            'start_date' => now()->subDays(3),
            'due_date' => now()->addDays(14),
        ]);
        ProjectMember::create(['project_id' => $aiProject->id, 'user_id' => $owner->id, 'role' => 'admin']);

        $aiSprint = TaskList::create(['workspace_id' => $workspace->id, 'project_id' => $aiProject->id, 'name' => 'Sprint 1', 'position' => 0]);

        $t1 = Task::create([
            'workspace_id' => $workspace->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDev->id,
            'status_id' => $statuses['in-progress']->id,
            'creator_id' => $owner->id,
            'title' => 'Configure SMTP & Email Verification',
            'description' => 'Verify outbound mail delivery via tasklist@cyberwrath.tech.',
            'priority' => 'urgent',
            'due_date' => now()->addDays(1),
            'estimated_minutes' => 120,
            'position' => 0,
        ]);
        $t1->assignees()->sync([$owner->id]);
        $t1->tags()->sync([$tagBackend->id]);

        Task::create([
            'workspace_id' => $workspace->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDev->id,
            'parent_id' => $t1->id,
            'status_id' => $statuses['done']->id,
            'creator_id' => $owner->id,
            'title' => 'Test SMTPS connection on port 465',
            'priority' => 'normal',
            'completed_at' => now(),
            'position' => 0,
        ]);

        $t2 = Task::create([
            'workspace_id' => $workspace->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webBugs->id,
            'status_id' => $statuses['to-do']->id,
            'creator_id' => $owner->id,
            'title' => 'Review Kanban board & List View filters',
            'priority' => 'high',
            'due_date' => now()->addDays(3),
            'position' => 0,
        ]);
        $t2->assignees()->sync([$owner->id]);
        $t2->tags()->sync([$tagFrontend->id, $tagBug->id]);

        $t3 = Task::create([
            'workspace_id' => $workspace->id,
            'project_id' => $webProject->id,
            'task_list_id' => $webDeploy->id,
            'status_id' => $statuses['in-review']->id,
            'creator_id' => $owner->id,
            'title' => 'Prepare production deployment checklist',
            'priority' => 'normal',
            'due_date' => now(),
            'position' => 0,
        ]);
        $t3->assignees()->sync([$owner->id]);

        $t4 = Task::create([
            'workspace_id' => $workspace->id,
            'project_id' => $aiProject->id,
            'task_list_id' => $aiSprint->id,
            'status_id' => $statuses['to-do']->id,
            'creator_id' => $owner->id,
            'title' => 'Integrate client onboarding webhook',
            'priority' => 'high',
            'due_date' => now()->addDays(5),
            'position' => 0,
        ]);
        $t4->assignees()->sync([$owner->id]);
        $t4->tags()->sync([$tagAi->id]);

        TaskComment::create([
            'task_id' => $t1->id,
            'user_id' => $owner->id,
            'body' => 'Workspace initialized for CyberWrath Projects.',
        ]);

        $logger->logTask($t1, $owner, 'task_created', 'Created task "Configure SMTP & Email Verification"');
    }
}
