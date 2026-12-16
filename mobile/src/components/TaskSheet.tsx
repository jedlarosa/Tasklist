"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, MessageSquare, Plus, Trash2, X } from "lucide-react";
import { taskApi } from "@/lib/api";
import type { Task, TaskPriority, TaskStatus, UserSummary } from "@/lib/types";

interface Props {
  taskId: number | null;
  statuses: TaskStatus[];
  members: UserSummary[];
  onClose: () => void;
  onUpdated: (task: Task) => void;
  onCreated: (task: Task) => void;
  onDeleted: (taskId: number) => void;
}

export default function TaskSheet({
  taskId,
  statuses,
  members,
  onClose,
  onUpdated,
  onCreated,
  onDeleted,
}: Props) {
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [commentBody, setCommentBody] = useState("");

  const loadTask = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await taskApi.get(taskId);
      setTask(res.data);
      setTitle(res.data.title || "");
      setDescription(res.data.description || "");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (!taskId) return undefined;
    let cancelled = false;
    taskApi
      .get(taskId)
      .then((res) => {
        if (!cancelled) {
          setTask(res.data);
          setTitle(res.data.title || "");
          setDescription(res.data.description || "");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (!taskId) return null;

  const updateField = async (payload: Record<string, unknown>) => {
    if (!task) return;
    const res = await taskApi.update(task.id, payload);
    const merged = { ...task, ...res.data };
    setTask(merged);
    onUpdated(merged);
  };

  const changeStatus = async (statusId: number) => {
    if (!task) return;
    const res = await taskApi.updateStatus(task.id, statusId);
    const merged = { ...task, ...res.data };
    setTask(merged);
    onUpdated(merged);
  };

  const toggleComplete = async () => {
    if (!task) return;
    const done = statuses.find((s) => s.is_completed);
    const todo = statuses.find((s) => s.is_default) || statuses[0];
    const target = task.completed_at ? todo : done;
    if (target) await changeStatus(target.id);
  };

  const changePriority = async (priority: TaskPriority) => {
    if (!task) return;
    const res = await taskApi.updatePriority(task.id, priority);
    const merged = { ...task, ...res.data };
    setTask(merged);
    onUpdated(merged);
  };

  const toggleAssignee = async (userId: number) => {
    if (!task) return;
    const currentIds = (task.assignees || []).map((a) => a.id);
    const nextIds = currentIds.includes(userId)
      ? currentIds.filter((id) => id !== userId)
      : [...currentIds, userId];
    const res = await taskApi.updateAssignees(task.id, nextIds);
    const merged = { ...task, ...res.data };
    setTask(merged);
    onUpdated(merged);
  };

  const addSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !subtaskTitle.trim()) return;
    await taskApi.addSubtask(task.id, subtaskTitle.trim());
    setSubtaskTitle("");
    await loadTask();
  };

  const toggleSubtask = async (sub: Task) => {
    const done = statuses.find((s) => s.is_completed);
    const todo = statuses.find((s) => s.is_default) || statuses[0];
    const target = sub.completed_at ? todo : done;
    if (!target) return;
    await taskApi.updateStatus(sub.id, target.id);
    await loadTask();
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !commentBody.trim()) return;
    await taskApi.addComment(task.id, commentBody.trim());
    setCommentBody("");
    await loadTask();
  };

  const duplicateTask = async () => {
    if (!task) return;
    const res = await taskApi.duplicate(task.id);
    onCreated(res.data);
  };

  const deleteTask = async () => {
    if (!task || !confirm("Delete this task?")) return;
    await taskApi.delete(task.id);
    onDeleted(task.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#0f1422]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="truncate text-xs text-slate-500">
            {task?.project?.name} {task?.list ? `/ ${task.list.name}` : ""}
          </div>
          <div className="flex items-center gap-1.5">
            {task && (
              <>
                <button
                  type="button"
                  onClick={() => void toggleComplete()}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    task.completed_at
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {task.completed_at ? "Done" : "Complete"}
                </button>
                <button
                  type="button"
                  onClick={() => void duplicateTask()}
                  title="Duplicate"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 dark:border-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteTask()}
                  title="Delete"
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading || !task ? (
          <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
            Loading task...
          </div>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() =>
                  title.trim() && title !== task.title && void updateField({ title: title.trim() })
                }
                className="w-full rounded-lg border border-transparent bg-transparent text-lg font-bold text-slate-900 focus:border-slate-300 focus:px-2 focus:outline-hidden dark:text-white dark:focus:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-white/[0.02]">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Status
                </label>
                <select
                  value={task.status_id || ""}
                  onChange={(e) => void changeStatus(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  {statuses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Priority
                </label>
                <select
                  value={task.priority}
                  onChange={(e) => void changePriority(e.target.value as TaskPriority)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Due Date
                </label>
                <input
                  type="date"
                  value={task.due_date || ""}
                  onChange={(e) => void updateField({ due_date: e.target.value || null })}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            {/* Assignees */}
            {members.length > 0 && (
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Assignees
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const active = (task.assignees || []).some((a) => a.id === m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => void toggleAssignee(m.id)}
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

            {/* Description */}
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() =>
                  description !== (task.description || "") && void updateField({ description })
                }
                placeholder="Add description..."
                className="w-full rounded-xl border border-slate-200 bg-transparent p-3 text-xs focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-800"
              />
            </div>

            {/* Subtasks */}
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Subtasks ({task.subtasks?.length || 0})
              </label>
              <div className="space-y-1.5">
                {(task.subtasks || []).map((sub) => (
                  <label
                    key={sub.id}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(sub.completed_at)}
                        onChange={() => void toggleSubtask(sub)}
                        className="h-3.5 w-3.5 rounded text-[#5b4ee4]"
                      />
                      <span className={sub.completed_at ? "line-through text-slate-400" : ""}>
                        {sub.title}
                      </span>
                    </span>
                    <span className="text-[10px] text-slate-400">{sub.status?.name}</span>
                  </label>
                ))}
              </div>
              <form onSubmit={(e) => void addSubtask(e)} className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Add subtask..."
                  className="h-8 flex-1 rounded-lg border border-slate-200 bg-transparent px-2.5 text-xs dark:border-slate-700"
                />
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white dark:bg-[#5b4ee4]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
            </div>

            {/* Comments */}
            <div>
              <label className="mb-1.5 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <MessageSquare className="h-3 w-3" /> Comments ({task.comments?.length || 0})
              </label>
              <form onSubmit={(e) => void addComment(e)} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write comment or @mention..."
                  className="h-9 flex-1 rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#5b4ee4] px-3 text-xs font-semibold text-white"
                >
                  Send
                </button>
              </form>
              <div className="space-y-2">
                {(task.comments || []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200/80 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{c.user?.name}</span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(c.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{c.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
