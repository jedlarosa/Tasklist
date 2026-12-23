"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Flag,
  Folder,
  Home,
  Inbox,
  Kanban,
  KeyRound,
  Layers,
  ListChecks,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  Square,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { formatHMS, formatShortDuration, useTimeTracker } from "@/context/TimeTrackerContext";
import {
  authApi,
  dashboardApi,
  getApiBaseUrl,
  notificationApi,
  projectApi,
  setApiBaseUrl,
  taskApi,
  workspaceApi,
} from "@/lib/api";
import type { DashboardData, NotificationItem, Project, Task, WorkspaceSummary } from "@/lib/types";
import CreateTaskModal from "./CreateTaskModal";
import TaskSheet from "./TaskSheet";
import WorkspacesView from "./WorkspacesView";

type TabId = "home" | "my-tasks" | "schedule" | "projects" | "workspaces" | "inbox" | "settings";
type TaskViewMode = "list" | "board";

const WS_STATUS_DOT: Record<string, string> = {
  active: "bg-emerald-500",
  on_hold: "bg-amber-500",
  archived: "bg-slate-400",
};

const WS_STATUS_LABEL: Record<string, string> = {
  active: "Active",
  on_hold: "On Hold",
  archived: "Archived",
};

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "text-rose-500",
  high: "text-amber-500",
  normal: "text-indigo-500",
  low: "text-slate-400",
};

export default function TaskApp() {
  const { user, currentWorkspace, workspaces, statuses, switchWorkspace, logout, refreshSession } =
    useAuth();
  const {
    activeTimer,
    elapsedSeconds,
    snapshotDue,
    lastScreenshotAt,
    nextCaptureInSeconds,
    busy: trackerBusy,
    syncVersion,
    hasElectronDesktop,
    startTimer,
    stopTimer,
    captureNow,
  } = useTimeTracker();

  const [tab, setTab] = useState<TabId>("home");
  const [vaultWorkspaceId, setVaultWorkspaceId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<TaskViewMode>("list");
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [selectedListId, setSelectedListId] = useState<number | null>(null);
  const [expandedProjects, setExpandedProjects] = useState<number[]>([]);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [workspaceList, setWorkspaceList] = useState<WorkspaceSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingData, setLoadingData] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createStatusId, setCreateStatusId] = useState<number | null>(null);
  const [newProjectName, setNewProjectName] = useState("");
  const [newListName, setNewListName] = useState("");
  const [serverUrlInput, setServerUrlInput] = useState(() => getApiBaseUrl());
  const [serverSavedMsg, setServerSavedMsg] = useState("");
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [profileEmail, setProfileEmail] = useState<string | null>(null);
  const [profileSavedMsg, setProfileSavedMsg] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSavedMsg, setPasswordSavedMsg] = useState("");

  const effectiveProfileName = profileName ?? user?.name ?? "";
  const effectiveProfileUsername = profileUsername ?? user?.username ?? "";
  const effectiveProfileEmail = profileEmail ?? user?.email ?? "";

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [dashRes, projRes, taskRes, notifRes, wsRes] = await Promise.all([
        dashboardApi.get(),
        projectApi.list(),
        taskApi.list({ per_page: 100 }),
        notificationApi.list(),
        workspaceApi.list(),
      ]);
      setDashboard(dashRes.data);
      setProjects(projRes.data || []);
      setTasks(taskRes.data || []);
      setNotifications(notifRes.data || []);
      setUnreadCount(notifRes.unread_count || 0);
      setWorkspaceList(wsRes.data || []);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (syncVersion === 0) return undefined;
    let cancelled = false;
    taskApi
      .list({ per_page: 100 })
      .then((res) => {
        if (!cancelled) setTasks(res.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [syncVersion]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      dashboardApi.get(),
      projectApi.list(),
      taskApi.list({ per_page: 100 }),
      notificationApi.list(),
      workspaceApi.list(),
    ])
      .then(([dashRes, projRes, taskRes, notifRes, wsRes]) => {
        if (cancelled) return;
        setDashboard(dashRes.data);
        setProjects(projRes.data || []);
        setTasks(taskRes.data || []);
        setNotifications(notifRes.data || []);
        setUnreadCount(notifRes.unread_count || 0);
        setWorkspaceList(wsRes.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentWorkspace?.id]);

  const members = useMemo(() => dashboard?.workspaceMembers || [], [dashboard]);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (tab === "my-tasks" && !(t.assignees || []).some((a) => a.id === user?.id)) {
        return false;
      }
      if (tab === "projects" && selectedProjectId && t.project_id !== selectedProjectId) {
        return false;
      }
      if (tab === "projects" && selectedListId && t.task_list_id !== selectedListId) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !t.title.toLowerCase().includes(q) &&
          !(t.description || "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, tab, user?.id, selectedProjectId, selectedListId, search]);

  const quickToggleComplete = async (task: Task) => {
    const done = statuses.find((s) => s.is_completed);
    const todo = statuses.find((s) => s.is_default) || statuses[0];
    const target = task.completed_at ? todo : done;
    if (!target) return;
    const res = await taskApi.updateStatus(task.id, target.id);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...res.data } : t)));
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const res = await projectApi.create({ name: newProjectName.trim(), color: "#5b4ee4" });
    setNewProjectName("");
    setProjects((prev) => [res.data, ...prev]);
    setSelectedProjectId(res.data.id);
    setSelectedListId(null);
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !newListName.trim()) return;
    const res = await projectApi.createList(selectedProjectId, { name: newListName.trim() });
    setNewListName("");
    setProjects((prev) =>
      prev.map((p) =>
        p.id === selectedProjectId ? { ...p, lists: [...(p.lists || []), res.data] } : p
      )
    );
  };

  const markNotifRead = async (id: string) => {
    await notificationApi.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await notificationApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: new Date().toISOString() })));
    setUnreadCount(0);
  };

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;

  const renderTaskGroups = () => (
    <div className="space-y-4">
      {viewMode === "list" ? (
        statuses.map((status) => {
          const groupTasks = visibleTasks.filter((t) => t.status_id === status.id);
          return (
            <div
              key={status.id}
              className="overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#111625]"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 dark:border-slate-800 dark:bg-white/[0.02]">
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: status.color }}
                  >
                    {status.name}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">{groupTasks.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCreateStatusId(status.id);
                    setCreateOpen(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#5b4ee4]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {groupTasks.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-slate-400">No tasks</p>
                ) : (
                  groupTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void quickToggleComplete(t)}
                          className={
                            t.completed_at
                              ? "text-emerald-500"
                              : "text-slate-300 hover:text-emerald-500 dark:text-slate-600"
                          }
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p
                            className={`truncate text-sm font-medium ${
                              t.completed_at ? "line-through text-slate-400" : ""
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {t.project?.name} {t.list ? `• ${t.list.name}` : ""}
                          </p>
                        </button>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {((t.tracked_seconds ?? 0) > 0 || activeTimer?.task_id === t.id) && (
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              activeTimer?.task_id === t.id
                                ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            <Clock className="h-2.5 w-2.5" />
                            {activeTimer?.task_id === t.id
                              ? formatHMS(elapsedSeconds)
                              : formatShortDuration(t.tracked_seconds)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            activeTimer?.task_id === t.id ? void stopTimer() : void startTimer(t.id)
                          }
                          title={activeTimer?.task_id === t.id ? "Stop timer" : "Start work timer"}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            activeTimer?.task_id === t.id
                              ? "bg-rose-600 text-white"
                              : "bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300"
                          }`}
                        >
                          {activeTimer?.task_id === t.id ? (
                            <Square className="h-2.5 w-2.5 fill-current" />
                          ) : (
                            <Play className="h-2.5 w-2.5 fill-current" />
                          )}
                        </button>
                        <Flag className={`h-3.5 w-3.5 ${PRIORITY_COLORS[t.priority] || ""}`} />
                        {t.due_date && (
                          <span className="text-[11px] text-slate-400">{t.due_date}</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {statuses.map((status) => {
            const colTasks = visibleTasks.filter((t) => t.status_id === status.id);
            return (
              <div
                key={status.id}
                className="flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/90 dark:border-slate-800 dark:bg-[#0d111d]"
              >
                <div className="h-1 w-full" style={{ backgroundColor: status.color }} />
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider">{status.name}</span>
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold dark:bg-slate-800">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2 px-2.5 pb-3">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTaskId(t.id)}
                      className="w-full cursor-pointer rounded-xl border border-slate-200/90 bg-white p-3 text-left shadow-2xs dark:border-slate-800 dark:bg-[#131929]"
                    >
                      <p className="text-xs font-semibold">{t.title}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 capitalize">
                          <Flag className={`h-3 w-3 ${PRIORITY_COLORS[t.priority] || ""}`} />
                          {t.priority}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {((t.tracked_seconds ?? 0) > 0 || activeTimer?.task_id === t.id) && (
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              <Clock className="h-2.5 w-2.5" />
                              {activeTimer?.task_id === t.id
                                ? formatHMS(elapsedSeconds)
                                : formatShortDuration(t.tracked_seconds)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (activeTimer?.task_id === t.id) {
                                void stopTimer();
                              } else {
                                void startTimer(t.id);
                              }
                            }}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              activeTimer?.task_id === t.id
                                ? "bg-rose-600 text-white"
                                : "bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300"
                            }`}
                          >
                            {activeTimer?.task_id === t.id ? "Stop" : "▶"}
                          </button>
                          <span>{t.due_date || "No due"}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setCreateStatusId(status.id);
                      setCreateOpen(true);
                    }}
                    className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-500 dark:border-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Task
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8fafc] dark:bg-[#090d16]">
      {/* Desktop Sidebar (Electron & Web) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#0d111d] md:flex">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="border-b border-slate-100 p-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#7b68ee] to-[#0ea5e9] text-xs font-black text-white">
                CW
              </div>
              <div className="min-w-0 flex-1">
                <select
                  value={currentWorkspace?.id || ""}
                  onChange={(e) => void switchWorkspace(Number(e.target.value))}
                  className="w-full truncate bg-transparent text-xs font-bold text-slate-900 focus:outline-hidden dark:text-white"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id} className="bg-white text-slate-900">
                      {ws.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[10px] text-slate-400">{user?.name}</p>
                  <button
                    type="button"
                    onClick={() => setTab("workspaces")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
                    title="Manage Workspaces"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        WS_STATUS_DOT[currentWorkspace?.status || "active"] || "bg-emerald-500"
                      }`}
                    />
                    {WS_STATUS_LABEL[currentWorkspace?.status || "active"] || "Active"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-2.5">
            <div className="space-y-0.5">
              {[
                { id: "home" as TabId, label: "Home", icon: Home },
                { id: "my-tasks" as TabId, label: "My Tasks", icon: ListChecks },
                { id: "schedule" as TabId, label: "Calendar", icon: CalendarDays },
                { id: "inbox" as TabId, label: "Inbox", icon: Inbox, badge: unreadCount },
                { id: "projects" as TabId, label: "Projects", icon: Folder },
                { id: "workspaces" as TabId, label: "Workspaces", icon: Layers, badge: workspaceList.length || workspaces.length },
                { id: "settings" as TabId, label: "Settings", icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id && (item.id !== "projects" || !selectedProjectId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      if (item.id === "workspaces") {
                        setVaultWorkspaceId(null);
                      }
                      if (item.id === "projects") {
                        setSelectedProjectId(null);
                        setSelectedListId(null);
                      }
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="rounded-full bg-[#5b4ee4] px-1.5 py-0.5 text-[10px] text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div>
              <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Projects
              </p>
              <div className="space-y-0.5">
                {projects.map((p) => {
                  const expanded = expandedProjects.includes(p.id);
                  const active = tab === "projects" && selectedProjectId === p.id && !selectedListId;
                  return (
                    <div key={p.id}>
                      <div
                        className={`flex items-center gap-1 rounded-lg px-1.5 py-1.5 text-xs ${
                          active
                            ? "bg-indigo-50 font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300"
                            : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProjects((prev) =>
                              prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                            )
                          }
                          className="p-0.5 text-slate-400"
                        >
                          {expanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTab("projects");
                            setSelectedProjectId(p.id);
                            setSelectedListId(null);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="truncate">{p.name}</span>
                        </button>
                      </div>
                      {expanded && (p.lists || []).length > 0 && (
                        <div className="ml-5 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2 dark:border-slate-800">
                          {p.lists?.map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => {
                                setTab("projects");
                                setSelectedProjectId(p.id);
                                setSelectedListId(l.id);
                              }}
                              className={`block w-full truncate rounded-md px-2 py-1 text-left text-[11px] ${
                                tab === "projects" && selectedListId === l.id
                                  ? "bg-indigo-50 font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300"
                                  : "text-slate-500 hover:bg-slate-100 dark:text-slate-400"
                              }`}
                            >
                              {l.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 p-2.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" /> Log Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-4 dark:border-slate-800 dark:bg-[#0d111d]">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#7b68ee] to-[#0ea5e9] text-[10px] font-black text-white md:hidden">
              CW
            </div>
            <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {tab === "home" && (currentWorkspace?.name || "Home")}
              {tab === "my-tasks" && "My Tasks"}
              {tab === "schedule" && "Calendar"}
              {tab === "inbox" && "Inbox"}
              {tab === "workspaces" && "Workspaces"}
              {tab === "projects" && (activeProject ? activeProject.name : "Projects")}
              {tab === "settings" && "Settings"}
            </h2>
            {currentWorkspace && (
              <button
                type="button"
                onClick={() => setTab("workspaces")}
                className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 sm:inline-flex dark:border-slate-700 dark:bg-white/[0.04] dark:text-slate-300"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    WS_STATUS_DOT[currentWorkspace.status || "active"] || "bg-emerald-500"
                  }`}
                />
                {WS_STATUS_LABEL[currentWorkspace.status || "active"] || "Active"}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("inbox")}
              title="Inbox & Notifications"
              className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 md:hidden dark:border-slate-700"
            >
              <Bell className="h-3.5 w-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              title="Refresh"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateStatusId(null);
                setCreateOpen(true);
              }}
              disabled={projects.length === 0}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#5b4ee4] px-3 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Task
            </button>
          </div>
        </header>

        {/* Active Live Work Timer Bar */}
        {activeTimer?.is_running && (
          <div
            className={`border-b px-4 py-2 ${
              snapshotDue && !hasElectronDesktop
                ? "border-amber-300 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 dark:border-amber-500/40 dark:from-amber-950/40 dark:via-[#111625] dark:to-amber-950/20"
                : "border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-emerald-50/60 dark:border-indigo-500/30 dark:from-indigo-950/50 dark:via-[#111625] dark:to-emerald-950/30"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-600" />
                </span>
                <span className="font-mono text-xs font-bold text-[#5b4ee4] dark:text-indigo-300">
                  {formatHMS(elapsedSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTaskId(activeTimer.task_id)}
                  className="truncate font-semibold text-slate-900 hover:underline dark:text-white"
                >
                  {activeTimer.task?.title || `Task #${activeTimer.task_id}`}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {snapshotDue && !hasElectronDesktop ? (
                  <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    Snapshot Due
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {lastScreenshotAt
                      ? `Snapped ${new Date(lastScreenshotAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                      : hasElectronDesktop
                        ? "Auto Snapshots ON"
                        : "One-Shot Snapshots"}
                    {nextCaptureInSeconds !== null && nextCaptureInSeconds > 0 && (
                      <span className="opacity-75">({formatHMS(nextCaptureInSeconds).slice(3)})</span>
                    )}
                  </span>
                )}
                <button
                  type="button"
                  disabled={trackerBusy}
                  onClick={() => void captureNow()}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                    snapshotDue && !hasElectronDesktop
                      ? "bg-amber-500 text-white"
                      : "border border-indigo-200 bg-white text-[#5b4ee4] dark:border-indigo-500/30 dark:bg-white/[0.04] dark:text-indigo-300"
                  }`}
                >
                  <Camera className="h-3 w-3" /> {snapshotDue ? "Take Snapshot" : "Snap"}
                </button>
                <button
                  type="button"
                  disabled={trackerBusy}
                  onClick={() => void stopTimer()}
                  className="rounded-lg bg-rose-600 px-2.5 py-0.5 text-[10px] font-semibold text-white"
                >
                  Stop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-6 md:pb-6">
          {tab === "home" && (
            <div className="space-y-5">
              {/* Workspace Hero Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-indigo-50/60 p-4 dark:border-slate-800 dark:from-[#111625] dark:via-[#111625] dark:to-indigo-950/20">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5b4ee4] dark:text-indigo-300">
                      {currentWorkspace?.name || "Workspace"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          WS_STATUS_DOT[currentWorkspace?.status || "active"] || "bg-emerald-500"
                        }`}
                      />
                      {WS_STATUS_LABEL[currentWorkspace?.status || "active"] || "Active"}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                    Welcome back, {user?.name}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {currentWorkspace && (
                    <button
                      type="button"
                      onClick={() => {
                        setVaultWorkspaceId(currentWorkspace.id);
                        setTab("workspaces");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.04] dark:text-slate-200"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#5b4ee4]" /> Credentials
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setVaultWorkspaceId(null);
                      setTab("workspaces");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.04] dark:text-slate-200"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#5b4ee4]" /> Workspaces ({workspaceList.length || workspaces.length})
                  </button>
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Total Tasks", val: dashboard?.stats.total ?? 0, dot: "bg-indigo-500" },
                  { label: "In Progress", val: dashboard?.stats.in_progress ?? 0, dot: "bg-sky-500" },
                  { label: "Overdue", val: dashboard?.stats.overdue ?? 0, dot: "bg-rose-500" },
                  { label: "Completion", val: `${dashboard?.stats.completion_rate ?? 0}%`, dot: "bg-emerald-500" },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111625]"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${k.dot}`} />
                      <p className="text-[11px] font-semibold text-slate-400">{k.label}</p>
                    </div>
                    <p className="mt-1.5 text-2xl font-bold">{k.val}</p>
                  </div>
                ))}
              </div>

              {/* My Open Work */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold">My Work</h3>
                  <button
                    type="button"
                    onClick={() => setTab("my-tasks")}
                    className="text-xs font-semibold text-[#5b4ee4]"
                  >
                    See All →
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(dashboard?.myAssignedTasks || []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No open tasks assigned to you.
                    </p>
                  ) : (
                    dashboard?.myAssignedTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTaskId(t.id)}
                        className="flex w-full items-center justify-between py-2.5 text-left"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{t.title}</p>
                          <p className="text-[11px] text-slate-400">{t.project?.name}</p>
                        </div>
                        <span
                          className="ml-2 shrink-0 rounded px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: t.status?.color || "#64748b" }}
                        >
                          {t.status?.name}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Notifications & Recent Activity */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold">Notifications</h3>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("inbox")}
                      className="text-xs font-semibold text-[#5b4ee4]"
                    >
                      Inbox →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        You&apos;re all caught up.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read_at) {
                              void markNotifRead(n.id);
                            }
                            if (n.data?.task_id) {
                              setSelectedTaskId(n.data.task_id);
                            } else {
                              setTab("inbox");
                            }
                          }}
                          className={`flex w-full items-start gap-2 py-2 text-left text-xs ${
                            !n.read_at ? "font-semibold" : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                              !n.read_at ? "bg-[#5b4ee4]" : "bg-slate-300 dark:bg-slate-700"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-slate-800 dark:text-slate-200">
                              {n.data?.message || n.data?.task_title || "Task activity"}
                            </p>
                            <span className="text-[10px] text-slate-400">
                              {new Date(n.created_at).toLocaleString()}
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                  <h3 className="mb-3 text-sm font-bold">Recent Activity</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(dashboard?.recentActivity || []).length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        No recent activity.
                      </p>
                    ) : (
                      (dashboard?.recentActivity || []).slice(0, 6).map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          disabled={!act.task_id}
                          onClick={() => act.task_id && setSelectedTaskId(act.task_id)}
                          className="block w-full py-2 text-left text-xs text-slate-600 disabled:cursor-default dark:text-slate-400"
                        >
                          <span className="font-semibold text-slate-900 dark:text-slate-200">
                            {act.user?.name || "System"}
                          </span>{" "}
                          {act.description}
                          <span className="block text-[10px] text-slate-400">
                            {new Date(act.created_at).toLocaleString()}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Team Workload */}
              {members.length > 0 && (
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                  <h3 className="mb-3 text-sm font-bold">Team Workload</h3>
                  <div className="space-y-2.5">
                    {members.map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold">{m.name}</p>
                          <p className="text-[10px] text-slate-400">{m.role_name}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                            {m.open_tasks} open
                          </span>
                          {m.overdue_tasks > 0 && (
                            <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                              {m.overdue_tasks} late
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "my-tasks" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter tasks..."
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-[#111625]"
                  />
                </div>
                <div className="flex rounded-xl bg-slate-200/70 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      viewMode === "list" ? "bg-white text-[#5b4ee4] dark:bg-[#111625]" : ""
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" /> List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("board")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      viewMode === "board" ? "bg-white text-[#5b4ee4] dark:bg-[#111625]" : ""
                    }`}
                  >
                    <Kanban className="h-3.5 w-3.5" /> Board
                  </button>
                </div>
              </div>
              {renderTaskGroups()}
            </div>
          )}

          {tab === "projects" && !selectedProjectId && (
            <div className="space-y-4">
              <form onSubmit={(e) => void handleCreateProject(e)} className="flex gap-2">
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Create a new project..."
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#111625]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#5b4ee4] px-4 text-xs font-semibold text-white"
                >
                  New Project
                </button>
              </form>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setSelectedListId(null);
                    }}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-indigo-300 dark:border-slate-800 dark:bg-[#111625]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-bold">
                        <span
                          className="h-3 w-3 rounded-[3px]"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
                        {(p.status || "active").replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {p.lists?.length || 0} lists • {p.total_tasks} tasks • {p.progress}% done
                    </p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${p.progress}%`, backgroundColor: p.color }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === "projects" && selectedProjectId && activeProject && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(null);
                    setSelectedListId(null);
                  }}
                  className="text-xs font-semibold text-[#5b4ee4]"
                >
                  ← All Projects
                </button>
                <div className="flex rounded-xl bg-slate-200/70 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      viewMode === "list" ? "bg-white text-[#5b4ee4] dark:bg-[#111625]" : ""
                    }`}
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("board")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      viewMode === "board" ? "bg-white text-[#5b4ee4] dark:bg-[#111625]" : ""
                    }`}
                  >
                    Board
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedListId(null)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    !selectedListId
                      ? "bg-[#5b4ee4] text-white"
                      : "bg-white text-slate-600 dark:bg-[#111625] dark:text-slate-300"
                  }`}
                >
                  All Lists
                </button>
                {(activeProject.lists || []).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedListId(l.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      selectedListId === l.id
                        ? "bg-[#5b4ee4] text-white"
                        : "bg-white text-slate-600 dark:bg-[#111625] dark:text-slate-300"
                    }`}
                  >
                    {l.name}
                  </button>
                ))}
                <form onSubmit={(e) => void handleCreateList(e)} className="ml-auto flex gap-1.5">
                  <input
                    type="text"
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    placeholder="+ List"
                    className="h-7 w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#111625]"
                  />
                </form>
              </div>

              {renderTaskGroups()}
            </div>
          )}

          {tab === "schedule" && (() => {
            const todayKey = new Date().toISOString().slice(0, 10);
            const scheduled = tasks
              .filter((t) => Boolean(t.due_date))
              .sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));
            const groupedDates = scheduled.reduce<Record<string, Task[]>>((acc, t) => {
              const key = t.due_date as string;
              if (!acc[key]) acc[key] = [];
              acc[key].push(t);
              return acc;
            }, {});
            const entries = Object.entries(groupedDates);

            return (
              <div className="space-y-4">
                {entries.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-[#111625]">
                    No tasks have due dates yet.
                  </div>
                ) : (
                  entries.map(([dateKey, items]) => {
                    const isOverdueGroup = dateKey < todayKey;
                    const isTodayGroup = dateKey === todayKey;
                    return (
                      <div
                        key={dateKey}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            {dateKey}
                            {isTodayGroup ? " • Today" : isOverdueGroup ? " • Past Due" : ""}
                          </h3>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800">
                            {items.length}
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {items.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSelectedTaskId(t.id)}
                              className="flex w-full items-center justify-between py-2 text-left text-xs"
                            >
                              <div className="min-w-0">
                                <p className={`truncate font-semibold ${t.completed_at ? "line-through text-slate-400" : ""}`}>
                                  {t.title}
                                </p>
                                <p className="text-[11px] text-slate-400">{t.project?.name}</p>
                              </div>
                              <span
                                className="ml-2 shrink-0 rounded px-2 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: t.status?.color || "#64748b" }}
                              >
                                {t.status?.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })()}

          {tab === "workspaces" && (
            <WorkspacesView
              workspaces={workspaceList.length > 0 ? workspaceList : workspaces}
              currentWorkspaceId={currentWorkspace?.id}
              vaultWorkspaceId={vaultWorkspaceId}
              onSelectVaultWorkspace={setVaultWorkspaceId}
              onSwitchWorkspace={async (workspaceId) => {
                await switchWorkspace(workspaceId);
                await loadAll();
              }}
              onWorkspacesChanged={async () => {
                await refreshSession();
                await loadAll();
              }}
            />
          )}

          {tab === "inbox" && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-[#111625]"
                >
                  Mark all read
                </button>
              </div>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111625]">
                {notifications.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-400">No notifications.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => !n.read_at && void markNotifRead(n.id)}
                      className={`cursor-pointer p-3.5 text-xs ${
                        n.read_at ? "text-slate-500" : "bg-indigo-50/50 font-semibold dark:bg-indigo-500/10"
                      }`}
                    >
                      <p>{n.data.message}</p>
                      <span className="mt-1 block text-[10px] text-slate-400">
                        {new Date(n.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "settings" && (
            <div className="mx-auto max-w-xl space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                <h3 className="mb-2 text-sm font-bold">Account &amp; Workspace</h3>
                <p className="text-xs text-slate-500">
                  Signed in as <strong>{user?.name}</strong> ({user?.email})
                </p>
                <div className="mt-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Active Workspace
                  </label>
                  <select
                    value={currentWorkspace?.id || ""}
                    onChange={(e) => void switchWorkspace(Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name} ({ws.role_name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                <h3 className="mb-3 text-sm font-bold">Profile Details</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setProfileSavedMsg("");
                    try {
                      await authApi.updateProfile({
                        name: effectiveProfileName.trim(),
                        username: effectiveProfileUsername.trim(),
                        email: effectiveProfileEmail.trim(),
                      });
                      setProfileName(null);
                      setProfileUsername(null);
                      setProfileEmail(null);
                      await refreshSession();
                      setProfileSavedMsg("Profile updated.");
                    } catch (err) {
                      setProfileSavedMsg(err instanceof Error ? err.message : "Could not update profile.");
                    }
                  }}
                  className="space-y-2.5 text-xs"
                >
                  <input
                    type="text"
                    required
                    value={effectiveProfileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Full Name"
                    className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={effectiveProfileUsername}
                      onChange={(e) => setProfileUsername(e.target.value)}
                      placeholder="Username"
                      className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                    />
                    <input
                      type="email"
                      required
                      value={effectiveProfileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                      placeholder="Email"
                      className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-600">{profileSavedMsg}</span>
                    <button type="submit" className="rounded-xl bg-[#5b4ee4] px-3 py-1.5 font-semibold text-white">
                      Save Profile
                    </button>
                  </div>
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                <h3 className="mb-3 text-sm font-bold">Change Password</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setPasswordSavedMsg("");
                    try {
                      const res = await authApi.updatePassword({
                        current_password: currentPassword,
                        password: newPassword,
                        password_confirmation: confirmPassword,
                      });
                      setCurrentPassword("");
                      setNewPassword("");
                      setConfirmPassword("");
                      setPasswordSavedMsg(res.message);
                    } catch (err) {
                      setPasswordSavedMsg(err instanceof Error ? err.message : "Could not update password.");
                    }
                  }}
                  className="space-y-2.5 text-xs"
                >
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password"
                      className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                    />
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-600">{passwordSavedMsg}</span>
                    <button type="submit" className="rounded-xl bg-[#5b4ee4] px-3 py-1.5 font-semibold text-white">
                      Update Password
                    </button>
                  </div>
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]">
                <div className="mb-2 flex items-center gap-2">
                  <Server className="h-4 w-4 text-[#5b4ee4]" />
                  <h3 className="text-sm font-bold">Laravel API Connection</h3>
                </div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={serverUrlInput}
                    onChange={(e) => setServerUrlInput(e.target.value)}
                    className="h-9 flex-1 rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setApiBaseUrl(serverUrlInput);
                      setServerSavedMsg("Saved! Refreshing...");
                      void refreshSession().then(() => void loadAll());
                      setTimeout(() => setServerSavedMsg(""), 2500);
                    }}
                    className="rounded-xl bg-[#5b4ee4] px-3 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                </div>
                {serverSavedMsg && (
                  <p className="mt-2 text-xs text-emerald-600">{serverSavedMsg}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => void logout()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400"
              >
                <LogOut className="h-4 w-4" /> Log Out
              </button>
            </div>
          )}
        </main>

        {/* Mobile Bottom Tab Bar (Capacitor Android/iOS) */}
        <nav className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200/90 bg-white/95 pt-1.5 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#0d111d]/95">
          {[
            { id: "home" as TabId, label: "Home", icon: Home },
            { id: "my-tasks" as TabId, label: "Tasks", icon: ListChecks },
            { id: "schedule" as TabId, label: "Calendar", icon: CalendarDays },
            { id: "projects" as TabId, label: "Projects", icon: Folder },
            { id: "settings" as TabId, label: "Settings", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "workspaces") setVaultWorkspaceId(null);
                  setTab(item.id);
                }}
                className={`relative flex flex-col items-center gap-0.5 py-1 text-[10px] font-semibold ${
                  active ? "text-[#5b4ee4] dark:text-indigo-400" : "text-slate-400"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <CreateTaskModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        statuses={statuses}
        members={members}
        defaultProjectId={selectedProjectId}
        defaultListId={selectedListId}
        defaultStatusId={createStatusId}
        onCreated={(newTask) => setTasks((prev) => [...prev, newTask])}
      />

      <TaskSheet
        taskId={selectedTaskId}
        statuses={statuses}
        members={members}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={(updated) =>
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)))
        }
        onCreated={(newTask) => setTasks((prev) => [...prev, newTask])}
        onDeleted={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
