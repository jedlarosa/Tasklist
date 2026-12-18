"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Edit3, Folder, KeyRound, Layers, Plus, Search, Trash2, Users, X } from "lucide-react";
import { ApiError, workspaceApi } from "@/lib/api";
import type { WorkspaceStatus, WorkspaceSummary } from "@/lib/types";
import WorkspaceCredentialsPanel from "./WorkspaceCredentialsPanel";

interface Props {
  workspaces: WorkspaceSummary[];
  currentWorkspaceId?: number | null;
  vaultWorkspaceId?: number | null;
  onSelectVaultWorkspace?: (workspaceId: number | null) => void;
  onSwitchWorkspace: (workspaceId: number) => Promise<void>;
  onWorkspacesChanged: () => Promise<void>;
}

const STATUS_STYLE: Record<WorkspaceStatus, { label: string; dot: string; pill: string }> = {
  active: {
    label: "Active",
    dot: "bg-emerald-500",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  on_hold: {
    label: "On Hold",
    dot: "bg-amber-500",
    pill: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  archived: {
    label: "Archived",
    dot: "bg-slate-400",
    pill: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

function EditWorkspaceModal({
  workspace,
  onClose,
  onSaved,
}: {
  workspace: WorkspaceSummary;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description || "");
  const [status, setStatus] = useState<WorkspaceStatus>(workspace.status || "active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      await workspaceApi.update(workspace.id, {
        name: name.trim(),
        description: description.trim() || null,
        status,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update workspace.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111625]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Workspace</h3>
            <p className="text-xs text-slate-400">Update workspace details and status.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void submit(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-transparent px-3 text-sm focus:border-indigo-500 focus:outline-hidden dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as WorkspaceStatus)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-transparent p-3 text-sm focus:border-indigo-500 focus:outline-hidden dark:border-slate-700"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function WorkspacesView({
  workspaces,
  currentWorkspaceId,
  vaultWorkspaceId = null,
  onSelectVaultWorkspace,
  onSwitchWorkspace,
  onWorkspacesChanged,
}: Props) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | WorkspaceStatus>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newStatus, setNewStatus] = useState<WorkspaceStatus>("active");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [editingWorkspace, setEditingWorkspace] = useState<WorkspaceSummary | null>(null);
  const [internalVaultId, setInternalVaultId] = useState<number | null>(null);

  const activeVaultId = onSelectVaultWorkspace ? vaultWorkspaceId : internalVaultId;
  const setActiveVaultId = (id: number | null) => {
    if (onSelectVaultWorkspace) {
      onSelectVaultWorkspace(id);
    } else {
      setInternalVaultId(id);
    }
  };

  const activeVaultWorkspace = useMemo(
    () => (activeVaultId ? workspaces.find((w) => w.id === activeVaultId) || null : null),
    [activeVaultId, workspaces]
  );

  const counts = useMemo(
    () => ({
      all: workspaces.length,
      active: workspaces.filter((w) => (w.status || "active") === "active").length,
      on_hold: workspaces.filter((w) => w.status === "on_hold").length,
      archived: workspaces.filter((w) => w.status === "archived").length,
    }),
    [workspaces]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspaces.filter((ws) => {
      const wsStatus = ws.status || "active";
      if (statusFilter !== "all" && wsStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        ws.name.toLowerCase().includes(q) ||
        ws.slug.toLowerCase().includes(q) ||
        (ws.description || "").toLowerCase().includes(q)
      );
    });
  }, [workspaces, search, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      await workspaceApi.create({
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        status: newStatus,
      });
      setNewName("");
      setNewDesc("");
      setNewStatus("active");
      setCreateOpen(false);
      await onWorkspacesChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create workspace.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatus = async (ws: WorkspaceSummary, nextStatus: WorkspaceStatus) => {
    setError("");
    try {
      await workspaceApi.update(ws.id, { status: nextStatus });
      await onWorkspacesChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update workspace status.");
    }
  };

  const handleDelete = async (ws: WorkspaceSummary) => {
    if (!confirm(`Delete workspace "${ws.name}" and all its projects/tasks?`)) return;
    setError("");
    try {
      await workspaceApi.delete(ws.id);
      await onWorkspacesChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete workspace.");
    }
  };

  if (activeVaultWorkspace) {
    return (
      <WorkspaceCredentialsPanel
        workspace={activeVaultWorkspace}
        onBack={() => setActiveVaultId(null)}
        onCredentialsChanged={onWorkspacesChanged}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-indigo-50/50 p-4 dark:border-slate-800 dark:from-[#111625] dark:via-[#111625] dark:to-indigo-950/20">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] to-[#0ea5e9] text-white shadow-xs">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Workspaces &amp; Status</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Create, switch, monitor delivery status, or archive isolated team environments.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#4c3fd3]"
        >
          <Plus className="h-3.5 w-3.5" /> New Workspace
        </button>
      </div>

      {/* Inline Create Drawer */}
      {createOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs dark:border-indigo-500/30 dark:bg-[#111625]"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5b4ee4] dark:text-indigo-300">
              Create New Workspace
            </h4>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Workspace name..."
              className="h-9 rounded-xl border border-slate-200 bg-transparent px-3 text-xs sm:col-span-2 dark:border-slate-700"
            />
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as WorkspaceStatus)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Optional description..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#5b4ee4] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Summary */}
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            { key: "all", label: "All", dot: "bg-indigo-500", count: counts.all },
            { key: "active", label: "Active", dot: "bg-emerald-500", count: counts.active },
            { key: "on_hold", label: "On Hold", dot: "bg-amber-500", count: counts.on_hold },
            { key: "archived", label: "Archived", dot: "bg-slate-400", count: counts.archived },
          ] as const
        ).map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setStatusFilter(s.key)}
            className={`rounded-xl border p-2.5 text-left transition ${
              statusFilter === s.key
                ? "border-indigo-400 bg-indigo-50/50 dark:border-indigo-500/40 dark:bg-indigo-500/10"
                : "border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111625]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
              <span className="truncate">{s.label}</span>
            </div>
            <p className="mt-1 text-lg font-bold">{s.count}</p>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search workspaces..."
          className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-[#111625]"
        />
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Workspace Cards */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {filtered.map((ws) => {
          const wsStatus: WorkspaceStatus = ws.status || "active";
          const meta = STATUS_STYLE[wsStatus] || STATUS_STYLE.active;
          const isCurrent = Boolean(ws.is_current || ws.id === currentWorkspaceId);
          const rate = ws.completion_rate ?? 0;

          return (
            <div
              key={ws.id}
              className={`rounded-2xl border bg-white p-4 transition dark:bg-[#111625] ${
                isCurrent
                  ? "border-indigo-400/90 ring-1 ring-indigo-500/20 dark:border-indigo-500/40"
                  : "border-slate-200/80 dark:border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] to-[#0ea5e9] text-xs font-black text-white">
                    {ws.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {ws.name}
                      </h4>
                      {isCurrent && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300">
                          <CheckCircle2 className="h-2.5 w-2.5" /> Active Env
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      /{ws.slug} • {ws.role_name || "Member"}
                    </p>
                  </div>
                </div>

                {ws.can_edit ? (
                  <select
                    value={wsStatus}
                    onChange={(e) => void handleQuickStatus(ws, e.target.value as WorkspaceStatus)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold focus:outline-hidden ${meta.pill}`}
                  >
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                    <option value="archived">Archived</option>
                  </select>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                )}
              </div>

              <p className="mt-2.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {ws.description || "No description provided."}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Folder className="h-3 w-3" /> {ws.projects_count ?? 0} projects
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3" /> {ws.members_count ?? 0} members
                </span>
                <span>{ws.tasks_count ?? 0} tasks</span>
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3" /> {ws.credentials_count ?? 0} logins
                </span>
              </div>

              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                  <span>Completion ({ws.completed_tasks_count ?? 0}/{ws.tasks_count ?? 0})</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">{rate}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#5b4ee4] to-[#0ea5e9]"
                    style={{ width: `${rate}%` }}
                  />
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                {ws.can_view_credentials !== false && (
                  <button
                    type="button"
                    onClick={() => setActiveVaultId(ws.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-[#5b4ee4] dark:border-slate-700 dark:text-slate-200"
                  >
                    <KeyRound className="h-3 w-3" /> Credentials
                  </button>
                )}
                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => void onSwitchWorkspace(ws.id)}
                    className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300"
                  >
                    Switch
                  </button>
                )}
                {ws.can_edit && (
                  <button
                    type="button"
                    onClick={() => setEditingWorkspace(ws)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                )}
                {ws.can_delete && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(ws)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:border-rose-500/30 dark:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {editingWorkspace && (
        <EditWorkspaceModal
          key={editingWorkspace.id}
          workspace={editingWorkspace}
          onClose={() => setEditingWorkspace(null)}
          onSaved={onWorkspacesChanged}
        />
      )}
    </div>
  );
}
