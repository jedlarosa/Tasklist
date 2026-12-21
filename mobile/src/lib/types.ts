export interface UserSummary {
  id: number;
  name: string;
  username: string;
  email: string;
  profile_picture?: string | null;
}

export interface TaskStatus {
  id: number;
  workspace_id: number;
  name: string;
  slug: string;
  color: string;
  position: number;
  is_default: boolean;
  is_completed: boolean;
}

export type WorkspaceStatus = "active" | "on_hold" | "archived";

export type CredentialCategory =
  | "wordpress"
  | "server"
  | "database"
  | "hosting"
  | "domain"
  | "api"
  | "email"
  | "general";

export type CredentialEnvironment = "production" | "staging" | "development" | "other";

export interface WorkspaceCredential {
  id: number;
  workspace_id: number;
  title: string;
  category: CredentialCategory;
  environment: CredentialEnvironment;
  url?: string | null;
  username?: string | null;
  secret?: string | null;
  notes?: string | null;
  creator?: { id: number; name: string; username: string } | null;
  updater?: { id: number; name: string; username: string } | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface WorkspaceSummary {
  id: number;
  name: string;
  slug: string;
  status?: WorkspaceStatus;
  description?: string | null;
  owner_id?: number;
  owner?: UserSummary;
  role_name?: string;
  is_current?: boolean;
  members_count?: number;
  projects_count?: number;
  credentials_count?: number;
  tasks_count?: number;
  completed_tasks_count?: number;
  overdue_tasks_count?: number;
  completion_rate?: number;
  can_edit?: boolean;
  can_delete?: boolean;
  can_view_credentials?: boolean;
  can_manage_credentials?: boolean;
  created_at?: string | null;
  statuses?: TaskStatus[];
}

export interface TaskList {
  id: number;
  workspace_id: number;
  project_id: number;
  name: string;
  description?: string | null;
  color?: string | null;
  position: number;
  is_archived: boolean;
  tasks_count: number;
  completed_tasks_count: number;
  progress: number;
}

export interface ProjectMember extends UserSummary {
  role: string;
}

export interface Project {
  id: number;
  workspace_id: number;
  owner_id: number;
  name: string;
  description?: string | null;
  icon: string;
  color: string;
  status: string;
  start_date?: string | null;
  due_date?: string | null;
  is_archived: boolean;
  total_tasks: number;
  completed_tasks: number;
  progress: number;
  owner?: UserSummary;
  lists?: TaskList[];
  members?: ProjectMember[];
}

export interface Tag {
  id: number;
  name: string;
  color: string;
}

export interface TaskComment {
  id: number;
  body: string;
  edited_at?: string | null;
  created_at: string;
  user?: UserSummary | null;
}

export interface TaskActivity {
  id: number;
  task_id?: number | null;
  project_id?: number | null;
  action: string;
  description: string;
  created_at: string;
  project?: { id: number; name: string } | null;
  user?: { id: number; name: string; username: string } | null;
}

export interface TaskAttachment {
  id: number;
  original_name: string;
  mime_type?: string | null;
  file_size: number;
  created_at: string;
  download_url: string;
}

export interface TaskTimeScreenshot {
  id: number;
  workspace_id: number;
  task_id: number;
  task_time_entry_id: number;
  user_id: number;
  original_name: string;
  mime_type: string;
  file_size: number;
  capture_source: string;
  captured_at: string;
  image_url: string;
  user?: {
    id: number;
    name: string;
    username: string;
    profile_picture?: string | null;
  } | null;
}

export interface TaskTimeEntry {
  id: number;
  workspace_id: number;
  project_id: number;
  task_id: number;
  user_id: number;
  mode: "timer" | "manual";
  started_at: string;
  ended_at?: string | null;
  duration_seconds: number;
  elapsed_seconds: number;
  note?: string | null;
  is_running: boolean;
  created_at: string;
  user?: {
    id: number;
    name: string;
    username: string;
    profile_picture?: string | null;
  } | null;
  task?: {
    id: number;
    title: string;
    actual_minutes?: number | null;
    project?: { id: number; name: string; color: string } | null;
    list?: { id: number; name: string } | null;
    status?: { id: number; name: string; color: string } | null;
  } | null;
  screenshots?: TaskTimeScreenshot[];
}

export type TaskPriority = "urgent" | "high" | "normal" | "low";

export interface Task {
  id: number;
  workspace_id: number;
  project_id: number;
  task_list_id: number;
  parent_id?: number | null;
  status_id?: number | null;
  creator_id: number;
  title: string;
  description?: string | null;
  priority: TaskPriority;
  start_date?: string | null;
  due_date?: string | null;
  estimated_minutes?: number | null;
  actual_minutes?: number | null;
  tracked_seconds?: number;
  position: number;
  is_archived: boolean;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  status?: {
    id: number;
    name: string;
    slug: string;
    color: string;
    is_completed: boolean;
  };
  project?: { id: number; name: string; color: string };
  list?: { id: number; name: string };
  creator?: UserSummary;
  assignees?: UserSummary[];
  tags?: Tag[];
  subtasks_count: number;
  completed_subtasks_count: number;
  comments_count: number;
  attachments_count: number;
  screenshots_count?: number;
  can_track_time?: boolean;
  subtasks?: Task[];
  comments?: TaskComment[];
  attachments?: TaskAttachment[];
  activities?: TaskActivity[];
  time_entries?: TaskTimeEntry[];
  time_screenshots?: TaskTimeScreenshot[];
}

export interface DashboardData {
  stats: {
    total: number;
    completed: number;
    in_progress: number;
    overdue: number;
    due_today: number;
    upcoming: number;
    completion_rate: number;
  };
  tasksByStatus: Array<{ name: string; color: string; count: number }>;
  tasksByPriority: Record<string, number>;
  upcomingDeadlines: Task[];
  recentlyUpdated: Task[];
  myAssignedTasks: Task[];
  projects: Project[];
  workspaceMembers: Array<
    UserSummary & { role_name: string; open_tasks: number; overdue_tasks: number }
  >;
  tags: Tag[];
  recentActivity: TaskActivity[];
  recentNotifications?: NotificationItem[];
  unreadNotificationsCount?: number;
}

export interface NotificationItem {
  id: string;
  type: string;
  data: {
    event_type?: string;
    message?: string;
    task_id?: number;
    task_title?: string;
    project_id?: number;
    actor_name?: string;
  };
  read_at?: string | null;
  created_at: string;
}

export interface SessionPayload {
  user: UserSummary;
  current_workspace: WorkspaceSummary | null;
  workspaces: WorkspaceSummary[];
  permissions: string[];
  token?: string;
}
