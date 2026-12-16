"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { ApiError, taskApi } from "@/lib/api";
import type { Project, Task, TaskPriority, TaskStatus, UserSummary } from "@/lib/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  statuses: TaskStatus[];
  members: UserSummary[];
  defaultProjectId?: number | null;
  defaultListId?: number | null;
  defaultStatusId?: number | null;
  onCreated: (task: Task) => void;
}

function CreateTaskForm({
  onClose,
  projects,
  statuses,
  members,
  defaultProjectId,
  defaultListId,
  defaultStatusId,
  onCreated,
}: Omit<Props, "isOpen">) {
  const initialProj = projects.find((p) => p.id === defaultProjectId) || projects[0];
  const [projectId, setProjectId] = useState(initialProj ? String(initialProj.id) : "");
  const [listId, setListId] = useState(
    defaultListId
      ? String(defaultListId)
      : initialProj?.lists?.[0]?.id
        ? String(initialProj.lists[0].id)
        : ""
  );
  const [statusId, setStatusId] = useState(
    defaultStatusId ? String(defaultStatusId) : statuses[0]?.id ? String(statuses[0].id) : ""
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [dueDate, setDueDate] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const selectedProject = projects.find((p) => String(p.id) === projectId) || projects[0];
  const lists = selectedProject?.lists || [];

  const handleProjectChange = (nextId: string) => {
    setProjectId(nextId);
    const proj = projects.find((p) => String(p.id) === nextId);
    setListId(proj?.lists?.[0]?.id ? String(proj.lists[0].id) : "");
  };

  const toggleAssignee = (uid: number) => {
    setAssigneeIds((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !listId) {
      setError("Select a list and enter a task title.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await taskApi.create({
        task_list_id: Number(listId),
        status_id: statusId ? Number(statusId) : undefined,
        title: title.trim(),
        description: description || null,
        priority,
        due_date: dueDate || null,
        assignee_ids: assigneeIds,
      });
      onCreated(res.data);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create task.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111625]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">New Task</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
            {error}
          </p>
        )}

        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Task Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to get done?"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                List *
              </label>
              <select
                required
                value={listId}
                onChange={(e) => setListId(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {lists.length === 0 && <option value="">No lists</option>}
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Status
              </label>
              <select
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700"
              />
            </div>
          </div>

          {members.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Assignees
              </label>
              <div className="flex flex-wrap gap-1.5">
                {members.map((m) => {
                  const active = assigneeIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleAssignee(m.id)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                        active
                          ? "border-[#5b4ee4] bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300"
                          : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400"
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes..."
              className="w-full rounded-xl border border-slate-300 bg-transparent p-2.5 text-xs focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CreateTaskModal(props: Props) {
  if (!props.isOpen) return null;
  const key = `${props.defaultProjectId ?? "none"}-${props.defaultListId ?? "none"}-${props.defaultStatusId ?? "none"}`;
  return <CreateTaskForm key={key} {...props} />;
}
