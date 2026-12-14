# AGENTS.md
# TaskFlow – Multi-User Project & Task Management System

## 1. PROJECT OVERVIEW

Build a professional, modern task and project management application inspired by ClickUp.

The application must support:
- Multiple users.
- Multiple workspaces.
- Multiple projects per workspace.
- Multiple lists per project.
- Multiple tasks per list.
- Subtasks.
- Kanban and List views.
- Customizable roles and permissions.
- Project-level access control.
- Personal task dashboards.
- Team collaboration.

The goal is to create a fully functional productivity platform, not a basic CRUD application.

## 2. EXISTING FRONTEND BASEPLATE

Use this repository as the frontend foundation:

https://gitlab.com/czar.gaba/baseplate-react

MANDATORY RULES:

1. Inspect the existing repository before writing code.
2. Understand its React architecture, routing, components, dependencies, styling and design system.
3. Reuse existing components whenever possible.
4. Preserve the baseplate's design language.
5. Do not replace the entire frontend with another template.
6. Do not unnecessarily rewrite existing functionality.
7. Integrate Laravel with the existing frontend architecture.
8. Follow existing naming and coding conventions.

Before implementation, provide a short architectural assessment and implementation plan based on the actual repository.

## 3. TECHNOLOGY STACK

Backend:
- Laravel (use the stable version compatible with the environment).
- PHP.
- MySQL.
- Laravel Eloquent ORM.
- Laravel Form Requests.
- Laravel Policies and Gates.
- Laravel API Resources.
- Laravel Sanctum or the appropriate authentication mechanism for the existing frontend architecture.

Frontend:
- Existing React baseplate.
- Existing UI component library.
- Existing routing system.
- Existing styling conventions.
- TypeScript if already supported or practical.
- React Query or an existing equivalent for server state.
- Appropriate drag-and-drop library for Kanban.

Database:
- MySQL.

Do not introduce unnecessary dependencies.

## 4. DATABASE CONFIGURATION

Use the following local development database:

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=tasklist
DB_USERNAME=root
DB_PASSWORD=

The password is empty.

Create the database if it does not exist.

Use migrations and seeders.

Never commit production credentials or secrets.

## 5. APPLICATION HIERARCHY

Implement the following hierarchy:

Workspace
  ├── Workspace Members
  ├── Projects
  │    ├── Project Members
  │    ├── Lists
  │    │    └── Tasks
  │    │         ├── Subtasks
  │    │         ├── Comments
  │    │         ├── Attachments
  │    │         └── Activity History
  │    └── Project Settings
  └── Workspace Settings

IMPORTANT:

- Every project belongs to a workspace.
- Every list belongs to a project.
- Every task belongs to a list.
- Every task must be associated with the correct workspace through its project and list.
- Subtasks belong to parent tasks.
- Projects must have independent lists and tasks.
- Prevent cross-workspace data access.

## 6. MULTI-WORKSPACE AND MULTI-USER SYSTEM

The application must support multiple users and workspaces.

Authentication features:
- Registration.
- Login.
- Logout.
- Forgot password.
- Password reset.
- Profile management.
- Change password.
- User invitation by email.

Workspace features:
- Create workspace.
- Edit workspace.
- Delete workspace.
- Switch workspace.
- Invite members.
- Remove members.
- Assign workspace roles.
- Manage workspace settings.

Users may belong to multiple workspaces.

Each workspace must have completely isolated projects, lists, tasks, memberships and settings.

## 7. ROLE-BASED ACCESS CONTROL (RBAC)

Implement database-driven role-based access control.

Default roles:

### Owner
- Full workspace access.
- Manage all users.
- Manage roles and permissions.
- Manage all projects.
- Manage workspace settings.
- Transfer ownership.
- Delete workspace.

### Admin
- Manage workspace members.
- Create and manage projects.
- Manage lists and tasks.
- Assign users.
- View reports.
- Manage project access.

### Manager
- Manage assigned projects.
- Manage project members.
- Manage lists and tasks.
- Assign tasks.
- View project reports.

### Member
- View authorized projects.
- Create tasks.
- Edit permitted tasks.
- Update task statuses.
- Add comments.
- Manage assigned tasks.

### Viewer
- Read-only access to authorized projects and tasks.

### Custom Roles

Allow administrators to create custom roles and configure permissions.

### Granular Permissions

Workspace:
- view_workspace
- edit_workspace
- delete_workspace
- manage_workspace_members
- manage_workspace_settings

Projects:
- view_projects
- create_projects
- edit_projects
- delete_projects
- manage_project_members

Lists:
- view_lists
- create_lists
- edit_lists
- delete_lists

Tasks:
- view_tasks
- create_tasks
- edit_tasks
- delete_tasks
- assign_tasks
- change_task_status
- change_task_priority
- manage_task_comments
- manage_task_attachments

Reports:
- view_reports
- export_reports

### Project-Level Access

A user can have different access levels in different projects.

Example:

- John: Admin in Website Development.
- Sarah: Member in Website Development.
- Mark: Viewer in Mobile Application.
- Peter: No access to Marketing.

Workspace membership is required before granting project membership.

Support individual permission overrides where appropriate.

Use Laravel Policies and Gates. All permission checks must be enforced by the backend.

## 8. PROJECT MANAGEMENT

Each workspace can contain unlimited projects.

Each project should have:

- Project name.
- Description.
- Icon.
- Color.
- Owner.
- Members.
- Start date.
- Due date.
- Project status.
- Progress percentage.
- Lists.
- Task statistics.
- Project activity.

Project actions:
- Create.
- Edit.
- Archive.
- Delete.
- Duplicate if practical.
- Manage members.
- Manage project permissions.
- View project progress.

### Project Templates

Allow users to create reusable project templates containing predefined lists and settings.

## 9. LIST MANAGEMENT

Every project must have its own independent lists.

Example:

Website Development:
- Development.
- Bug Fixes.
- Deployment.

Mobile Application:
- UI/UX Design.
- Development.
- Testing.

Marketing:
- Campaigns.
- Content Planning.

List features:
- Create list.
- Rename list.
- Edit description.
- Delete list.
- Archive list.
- Reorder lists.
- Move tasks between lists.
- View task count.
- View completion progress.

Lists must never accidentally display tasks belonging to another project.

## 10. TASK MANAGEMENT

Every task should support:

- Title.
- Description.
- Status.
- Priority.
- Start date.
- Due date.
- Creator.
- Multiple assignees.
- Project.
- List.
- Tags.
- Estimated duration.
- Actual duration.
- Parent task.
- Subtasks.
- Comments.
- Attachments.
- Activity history.
- Created timestamp.
- Updated timestamp.
- Completed timestamp.

### Default Statuses

- To Do.
- In Progress.
- In Review.
- Blocked.
- Done.

Allow workspace-level customization of statuses.

### Priorities

- Urgent.
- High.
- Normal.
- Low.

### Task Actions

- Create.
- Edit.
- Delete.
- Duplicate.
- Archive.
- Complete.
- Assign users.
- Change priority.
- Change status.
- Change deadline.
- Add tags.
- Add subtasks.
- Add comments.
- Upload attachments.

Use a task detail drawer or modal.

## 11. LIST VIEW

Build a professional ClickUp-style task table.

Columns:

- Checkbox.
- Task Name.
- Status.
- Priority.
- Assignees.
- Due Date.
- Tags.
- Project.
- Created Date.

Features:
- Sorting.
- Filtering.
- Searching.
- Grouping.
- Inline editing.
- Multi-selection.
- Bulk status updates.
- Bulk assignment.
- Bulk deletion.
- Expandable subtasks.
- Pagination.
- Saved views.

Filters:
- Status.
- Priority.
- Assignee.
- Due date.
- Project.
- List.
- Tags.
- Overdue.
- Completed.
- Unassigned.

## 12. KANBAN VIEW

Implement a fully functional drag-and-drop Kanban board.

Default columns:
- To Do.
- In Progress.
- In Review.
- Blocked.
- Done.

Task cards display:
- Task title.
- Priority.
- Assignee avatars.
- Due date.
- Tags.
- Subtask progress.
- Comment count.

Features:
- Drag between columns.
- Reorder cards.
- Create task within a column.
- Edit task.
- Delete task.
- Collapse columns.
- Task counts.
- Filtering.
- Search.

Persist all drag-and-drop changes to MySQL.

IMPORTANT:

List View and Kanban View must use the SAME underlying tasks.

Changing a task in one view must update every other view.

## 13. DASHBOARD

Create a personal dashboard with:

- Total Tasks.
- Completed Tasks.
- In Progress Tasks.
- Overdue Tasks.
- Due Today.
- Upcoming Tasks.
- Completion Rate.
- Recent Activity.

Additional widgets:
- Tasks by Status.
- Tasks by Priority.
- Upcoming Deadlines.
- Recently Updated Tasks.
- My Assigned Tasks.
- Project Progress.

Dashboard statistics must be calculated from authorized database records.

## 14. CALENDAR

Implement:
- Month View.
- Week View.
- Day View.

Features:
- Display tasks by due date.
- Drag tasks to change deadlines.
- Create tasks from calendar dates.
- Click tasks to open details.
- Filter by project.
- Filter by status.
- Priority indicators.

## 15. COMMENTS AND COLLABORATION

Implement task comments.

Features:
- Add comment.
- Edit own comment.
- Delete own comment.
- Mention users.
- Display author.
- Display timestamp.
- Activity history.

Track:
- Task creation.
- Status changes.
- Priority changes.
- Assignee changes.
- Due date changes.
- Comments.
- Completion.

## 16. NOTIFICATIONS

Implement in-app notifications.

Notify users when:
- Assigned a task.
- Mentioned in a comment.
- Someone comments on their task.
- A task deadline is approaching.
- A task becomes overdue.
- A task is updated.

Include:
- Notification dropdown.
- Notification page.
- Mark as read.
- Mark all as read.

Use Laravel notifications and queues where appropriate.

## 17. NAVIGATION AND UI

Main sidebar:

- Dashboard.
- My Tasks.
- Inbox.
- Projects.
- All Tasks.
- Calendar.
- Settings.

Sidebar requirements:
- Collapsible.
- Workspace switcher.
- User profile.
- Responsive mobile behavior.

Main interface:
- Search.
- Breadcrumbs.
- Create Task button.
- Filters.
- List/Kanban switcher.
- Task details drawer.

Maintain the baseplate's existing design system.

## 18. DATABASE TABLES

Implement appropriate normalized database tables.

Core:
- users
- workspaces
- workspace_members
- workspace_invitations

Projects:
- projects
- project_members
- project_templates

Lists:
- task_lists

Tasks:
- tasks
- task_statuses
- task_assignees
- tags
- task_tag

Collaboration:
- task_comments
- task_attachments
- task_activities

Permissions:
- roles
- permissions
- model_has_roles
- model_has_permissions
- role_has_permissions

Notifications:
- notifications

Views:
- saved_views

Use foreign keys, indexes, unique constraints and appropriate deletion behavior.

Use Spatie Laravel Permission if compatible with the selected Laravel version.

Avoid duplicate permission systems.

## 19. API ARCHITECTURE

Create RESTful API endpoints.

Authentication:
- /api/auth/register
- /api/auth/login
- /api/auth/logout
- /api/auth/me

Workspaces:
- /api/workspaces
- /api/workspaces/{workspace}
- /api/workspaces/{workspace}/members

Projects:
- /api/projects
- /api/projects/{project}
- /api/projects/{project}/members

Lists:
- /api/projects/{project}/lists
- /api/lists/{list}

Tasks:
- /api/tasks
- /api/tasks/{task}
- /api/tasks/{task}/status
- /api/tasks/{task}/priority
- /api/tasks/{task}/assignees
- /api/tasks/{task}/comments
- /api/tasks/{task}/subtasks

Dashboard:
- /api/dashboard

Notifications:
- /api/notifications

Use:
- Form Requests.
- API Resources.
- Pagination.
- Filtering.
- Sorting.
- Consistent error responses.
- Proper HTTP status codes.
- Authorization policies.

## 20. SECURITY

Security is mandatory.

- Protect every private route.
- Validate all incoming requests.
- Enforce workspace isolation.
- Enforce project permissions.
- Protect task attachments.
- Prevent unauthorized task modifications.
- Never trust IDs supplied by the frontend without authorization checks.
- Prevent privilege escalation.
- Secure invitation tokens.
- Use secure password hashing.
- Protect against mass assignment.
- Validate file uploads.
- Record sensitive permission changes.

Never rely on hiding frontend buttons as a security mechanism.

## 21. PERFORMANCE

- Prevent N+1 queries.
- Use eager loading.
- Add appropriate database indexes.
- Paginate large datasets.
- Debounce search.
- Optimize dashboard queries.
- Avoid loading every task at once.
- Use database transactions for multi-record operations.
- Use optimistic UI updates with rollback when appropriate.

## 22. TESTING

Implement automated tests for:

Authentication:
- Registration.
- Login.
- Logout.
- Password reset.

Multi-user:
- Workspace membership.
- Workspace isolation.
- Project membership.
- Role permissions.
- Custom permissions.
- Unauthorized access.

Tasks:
- Task CRUD.
- Task assignment.
- Status changes.
- Priority changes.
- Subtasks.
- Comments.
- Attachments.

Views:
- List filtering.
- Kanban status updates.
- Kanban ordering.
- Saved views.

## 23. DEVELOPMENT WORKFLOW

Work incrementally.

PHASE 1: Inspect the baseplate and establish Laravel integration.

PHASE 2: Database, migrations, authentication and workspace architecture.

PHASE 3: Multi-user membership, roles, permissions and invitations.

PHASE 4: Project and list management.

PHASE 5: Task management and task detail drawer.

PHASE 6: List View and Kanban View.

PHASE 7: Dashboard and Calendar.

PHASE 8: Comments, activity and notifications.

PHASE 9: Testing, security and performance.

PHASE 10: Final UI polish and documentation.

Do not skip phases without verifying their dependencies.

## 24. CODING STANDARDS

- Follow Laravel conventions.
- Use clean, reusable React components.
- Keep controllers focused.
- Use services only where business logic benefits from separation.
- Keep frontend components maintainable.
- Use consistent naming conventions.
- Avoid duplicated code.
- Avoid unnecessary abstractions.
- Use migrations instead of manual database modifications.
- Document important architectural decisions.
- Do not introduce mock data into production functionality.
- Do not leave core features as TODO placeholders.

## 25. COMPLETION REQUIREMENTS

The project is not complete until:

1. Laravel connects successfully to the tasklist database.
2. Users can register and authenticate.
3. Multiple users can join workspaces.
4. Workspace and project permissions work.
5. Projects have independent lists.
6. Lists contain independent tasks.
7. Tasks support subtasks and assignments.
8. List View works.
9. Kanban View works.
10. Changes persist in MySQL.
11. Dashboard uses actual data.
12. Calendar displays actual tasks.
13. Notifications work.
14. Unauthorized access is blocked.
15. Automated tests pass.
16. README contains installation instructions.

## FINAL INSTRUCTION

Start by inspecting the existing React baseplate.

Before modifying files:
1. Report the existing architecture.
2. Identify the best Laravel integration approach.
3. Identify reusable components.
4. Identify required dependencies.
5. Present an implementation plan.

Then implement phase by phase.

Do not stop after creating a UI mockup.

Build a complete, working, secure, multi-user ClickUp-inspired task management application.

Prioritize correctness, maintainability, security and a polished user experience.
