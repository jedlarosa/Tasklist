# TaskFlow – Multi-User Project & Task Management System

A full-stack, multi-user, ClickUp-inspired project and task management platform built on **Laravel 13**, **Inertia.js v3**, **React 19**, **Tailwind CSS v4**, **Laravel Sanctum**, **Spatie Laravel Permission**, and **MySQL**.

## Features

- **Multi-Workspace Architecture**: Isolated workspaces with workspace switching, creation, settings, and email invitations.
- **Database-Driven RBAC**: Default workspace roles (`Owner`, `Admin`, `Manager`, `Member`, `Viewer`), custom role creation with 25 granular permissions, and project-level access + permission overrides.
- **Projects & Independent Lists**: Project templates, progress tracking, archiving, and independent task lists per project.
- **Task Management**: Full task detail drawer with subtasks, multiple assignees, priorities, custom workspace statuses, tags, file attachments, comments with `@mentions`, and activity history.
- **List View & Kanban View**: ClickUp-style table (inline editing, multi-select bulk actions, grouping, sorting, filtering, expandable subtasks, saved views) and `@dnd-kit` drag-and-drop Kanban board backed by the same tasks.
- **Personal Dashboard & Calendar**: Real-time statistics from authorized records, project progress, upcoming deadlines, and FullCalendar (Month/Week/Day) with drag-and-drop deadline updates.
- **In-App Notifications**: Bell dropdown and Inbox page for task assignments, `@mentions`, and comments.

## Local Installation

1. **Clone & install dependencies**
   ```bash
   composer install
   npm install
   ```

2. **Configure environment**
   Copy `.env.example` to `.env` and configure MySQL:
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=tasklist
   DB_USERNAME=root
   DB_PASSWORD=
   ```

3. **Generate key, migrate, and seed**
   ```bash
   php artisan key:generate
   php artisan migrate --seed
   ```

4. **Build frontend & run**
   ```bash
   npm run build
   composer run dev
   ```

## Default Seeded Accounts

All seeded accounts use password: `password`

- **Owner**: `admin` (`admin@taskflow.local`)
- **Manager**: `sarah` (`sarah@taskflow.local`)
- **Member**: `mark` (`mark@taskflow.local`)
- **Viewer**: `peter` (`peter@taskflow.local`)

## Running Tests

```bash
php artisan test --compact
```
