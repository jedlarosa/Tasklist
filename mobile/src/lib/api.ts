import type {
  DashboardData,
  NotificationItem,
  Project,
  SessionPayload,
  Tag,
  Task,
  TaskList,
  TaskPriority,
  TaskTimeEntry,
  TaskTimeScreenshot,
  UserSummary,
  WorkspaceCredential,
  WorkspaceStatus,
  WorkspaceSummary,
} from "./types";

const TOKEN_KEY = "cyberwrath_sanctum_token";
const API_URL_KEY = "cyberwrath_api_url";

export function getDefaultApiUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
}

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") return getDefaultApiUrl();
  const saved = window.localStorage.getItem(API_URL_KEY);
  return (saved || getDefaultApiUrl()).replace(/\/+$/, "");
}

export function setApiBaseUrl(url: string): void {
  if (typeof window === "undefined") return;
  const cleaned = url.trim().replace(/\/+$/, "");
  if (cleaned) {
    window.localStorage.setItem(API_URL_KEY, cleaned);
  } else {
    window.localStorage.removeItem(API_URL_KEY);
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = {};
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      setToken(null);
    }
    throw new ApiError(
      (json.message as string) || `Request failed (${response.status})`,
      response.status,
      json.errors as Record<string, string[]> | undefined
    );
  }

  return json as T;
}

export const authApi = {
  login: (username: string, password: string) =>
    apiFetch<SessionPayload>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  register: (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    password_confirmation: string;
    workspace_name?: string;
  }) =>
    apiFetch<SessionPayload>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiFetch<{ message: string }>("/api/auth/logout", {
      method: "POST",
    }),

  me: () => apiFetch<SessionPayload>("/api/auth/me"),

  forgotPassword: (email: string) =>
    apiFetch<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
  }) =>
    apiFetch<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProfile: (payload: { name: string; username: string; email: string }) =>
    apiFetch<SessionPayload>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  updatePassword: (payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }) =>
    apiFetch<{ message: string }>("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};

export const workspaceApi = {
  list: () => apiFetch<{ data: WorkspaceSummary[] }>("/api/workspaces"),

  switchWorkspace: (workspaceId: number) =>
    apiFetch<{ data: SessionPayload["current_workspace"] }>(
      `/api/workspaces/${workspaceId}/switch`,
      { method: "POST" }
    ),

  create: (payload: { name: string; description?: string; status?: WorkspaceStatus }) =>
    apiFetch<{ data: WorkspaceSummary }>("/api/workspaces", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (
    workspaceId: number,
    payload: { name?: string; description?: string | null; status?: WorkspaceStatus }
  ) =>
    apiFetch<{ data: WorkspaceSummary }>(`/api/workspaces/${workspaceId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  delete: (workspaceId: number) =>
    apiFetch<{ message: string }>(`/api/workspaces/${workspaceId}`, {
      method: "DELETE",
    }),

  members: (workspaceId: number) =>
    apiFetch<{ data: Array<{ id: number; user_id: number; role_name: string; user: UserSummary }> }>(
      `/api/workspaces/${workspaceId}/members`
    ),

  credentials: (workspaceId: number) =>
    apiFetch<{ data: WorkspaceCredential[]; can_manage: boolean }>(
      `/api/workspaces/${workspaceId}/credentials`
    ),

  createCredential: (
    workspaceId: number,
    payload: {
      title: string;
      category: string;
      environment: string;
      url?: string | null;
      username?: string | null;
      secret?: string | null;
      notes?: string | null;
    }
  ) =>
    apiFetch<{ data: WorkspaceCredential }>(`/api/workspaces/${workspaceId}/credentials`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateCredential: (
    workspaceId: number,
    credentialId: number,
    payload: {
      title: string;
      category: string;
      environment: string;
      url?: string | null;
      username?: string | null;
      secret?: string | null;
      notes?: string | null;
    }
  ) =>
    apiFetch<{ data: WorkspaceCredential }>(
      `/api/workspaces/${workspaceId}/credentials/${credentialId}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),

  deleteCredential: (workspaceId: number, credentialId: number) =>
    apiFetch<{ message: string }>(`/api/workspaces/${workspaceId}/credentials/${credentialId}`, {
      method: "DELETE",
    }),
};

export const dashboardApi = {
  get: () => apiFetch<{ data: DashboardData }>("/api/dashboard"),
};

export const projectApi = {
  list: () => apiFetch<{ data: Project[] }>("/api/projects"),

  get: (id: number) => apiFetch<{ data: Project }>(`/api/projects/${id}`),

  create: (payload: { name: string; description?: string; color?: string }) =>
    apiFetch<{ data: Project }>("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createList: (projectId: number, payload: { name: string; description?: string }) =>
    apiFetch<{ data: TaskList }>(`/api/projects/${projectId}/lists`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const taskApi = {
  list: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== false) {
        query.set(k, String(v));
      }
    });
    const qs = query.toString();
    return apiFetch<{ data: Task[] }>(`/api/tasks${qs ? `?${qs}` : ""}`);
  },

  get: (id: number) => apiFetch<{ data: Task }>(`/api/tasks/${id}`),

  create: (payload: {
    task_list_id: number;
    status_id?: number;
    title: string;
    description?: string | null;
    priority?: TaskPriority;
    due_date?: string | null;
    assignee_ids?: number[];
    tag_ids?: number[];
  }) =>
    apiFetch<{ data: Task }>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (id: number, payload: Record<string, unknown>) =>
    apiFetch<{ data: Task }>(`/api/tasks/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  updateStatus: (id: number, statusId: number) =>
    apiFetch<{ data: Task }>(`/api/tasks/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status_id: statusId }),
    }),

  updatePriority: (id: number, priority: TaskPriority) =>
    apiFetch<{ data: Task }>(`/api/tasks/${id}/priority`, {
      method: "PATCH",
      body: JSON.stringify({ priority }),
    }),

  updateAssignees: (id: number, assigneeIds: number[]) =>
    apiFetch<{ data: Task }>(`/api/tasks/${id}/assignees`, {
      method: "PUT",
      body: JSON.stringify({ assignee_ids: assigneeIds }),
    }),

  duplicate: (id: number) =>
    apiFetch<{ data: Task }>(`/api/tasks/${id}/duplicate`, { method: "POST" }),

  delete: (id: number) =>
    apiFetch<{ message: string }>(`/api/tasks/${id}`, { method: "DELETE" }),

  addSubtask: (taskId: number, title: string) =>
    apiFetch<{ data: Task }>(`/api/tasks/${taskId}/subtasks`, {
      method: "POST",
      body: JSON.stringify({ title }),
    }),

  addComment: (taskId: number, body: string) =>
    apiFetch<{ data: unknown }>(`/api/tasks/${taskId}/comments`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),

  tags: () => apiFetch<{ data: Tag[] }>("/api/tags"),
};

export const notificationApi = {
  list: () =>
    apiFetch<{ data: NotificationItem[]; unread_count: number }>("/api/notifications"),

  markRead: (id: string) =>
    apiFetch<{ message: string }>(`/api/notifications/${id}/read`, { method: "POST" }),

  markAllRead: () =>
    apiFetch<{ message: string }>("/api/notifications/read-all", { method: "POST" }),
};

export const taskTimeApi = {
  active: () => apiFetch<{ data: TaskTimeEntry | null }>("/api/time-tracker/active"),

  start: (taskId: number, note?: string) =>
    apiFetch<{ data: TaskTimeEntry }>(`/api/tasks/${taskId}/time-entries/start`, {
      method: "POST",
      body: JSON.stringify({ note: note || null }),
    }),

  stop: (entryId: number, note?: string) =>
    apiFetch<{ data: TaskTimeEntry; task_actual_minutes: number | null }>(
      `/api/time-entries/${entryId}/stop`,
      {
        method: "POST",
        body: JSON.stringify(note !== undefined ? { note } : {}),
      }
    ),

  logManual: (taskId: number, payload: { duration_minutes: number; note?: string | null }) =>
    apiFetch<{ data: TaskTimeEntry; task_actual_minutes: number | null }>(
      `/api/tasks/${taskId}/time-entries/manual`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  deleteEntry: (entryId: number) =>
    apiFetch<{ message: string; task_actual_minutes: number | null }>(
      `/api/time-entries/${entryId}`,
      { method: "DELETE" }
    ),

  uploadScreenshot: (
    entryId: number,
    payload: { image_base64: string; capture_source?: string; captured_at?: string }
  ) =>
    apiFetch<{ data: TaskTimeScreenshot }>(`/api/time-entries/${entryId}/screenshots`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteScreenshot: (screenshotId: number) =>
    apiFetch<{ message: string }>(`/api/time-screenshots/${screenshotId}`, {
      method: "DELETE",
    }),
};

export async function fetchProtectedImageBlobUrl(imageUrl: string): Promise<string | null> {
  const token = getToken();
  const target = imageUrl.startsWith("http") ? imageUrl : `${getApiBaseUrl()}${imageUrl}`;
  const res = await fetch(target, {
    headers: {
      Accept: "image/*",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
