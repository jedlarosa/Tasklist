"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Camera, CheckCircle2, Clock, Copy, MessageSquare, Play, Plus, Square, Trash2, X } from "lucide-react";
import { ApiError, taskApi, taskTimeApi } from "@/lib/api";
import { formatHMS, formatShortDuration, useTimeTracker } from "@/context/TimeTrackerContext";
import type { Task, TaskPriority, TaskStatus, TaskTimeScreenshot, UserSummary } from "@/lib/types";
import ProtectedImage from "./ProtectedImage";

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
  const [timeMode, setTimeMode] = useState<"timer" | "manual">("timer");
  const [timerNote, setTimerNote] = useState("");
  const [manualHours, setManualHours] = useState("");
  const [manualMinutes, setManualMinutes] = useState("30");
  const [manualNote, setManualNote] = useState("");
  const [savingTime, setSavingTime] = useState(false);
  const [timeError, setTimeError] = useState("");
  const [previewShot, setPreviewShot] = useState<TaskTimeScreenshot | null>(null);

  const {
    activeTimer,
    elapsedSeconds,
    captureEnabled,
    setCaptureEnabled,
    intervalMinutes,
    setIntervalMinutes,
    snapshotDue,
    lastScreenshotAt,
    nextCaptureInSeconds,
    syncVersion,
    busy: trackerBusy,
    hasElectronDesktop,
    startTimer,
    stopTimer,
    captureNow,
  } = useTimeTracker();

  const loadTask = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await taskApi.get(taskId);
      setTask(res.data);
      setTitle(res.data.title || "");
      setDescription(res.data.description || "");
      onUpdated(res.data);
    } finally {
      setLoading(false);
    }
  }, [taskId, onUpdated]);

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
  }, [taskId, syncVersion]);

  if (!taskId) return null;

  const timeEntries = task?.time_entries || [];
  const timeScreenshots = task?.time_screenshots || [];
  const isTrackingThisTask = Boolean(activeTimer?.is_running && activeTimer.task_id === task?.id);
  const completedSeconds = timeEntries
    .filter((entry) => !entry.is_running)
    .reduce((sum, entry) => sum + (entry.duration_seconds || 0), 0);
  const totalDisplaySeconds = completedSeconds + (isTrackingThisTask ? elapsedSeconds : 0);

  const handleStartTimer = async () => {
    if (!task) return;
    setTimeError("");
    try {
      await startTimer(task.id, {
        note: timerNote.trim() || undefined,
        enableScreenshots: captureEnabled,
        intervalMins: intervalMinutes,
      });
      setTimerNote("");
      await loadTask();
    } catch (err) {
      setTimeError(err instanceof ApiError ? err.message : "Could not start timer.");
    }
  };

  const handleStopTimer = async () => {
    setTimeError("");
    try {
      await stopTimer();
      await loadTask();
    } catch (err) {
      setTimeError(err instanceof ApiError ? err.message : "Could not stop timer.");
    }
  };

  const handleLogManualTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const totalMinutes = (Number(manualHours || 0) * 60) + Number(manualMinutes || 0);
    if (totalMinutes < 1) {
      setTimeError("Enter at least 1 minute.");
      return;
    }
    setSavingTime(true);
    setTimeError("");
    try {
      await taskTimeApi.logManual(task.id, {
        duration_minutes: totalMinutes,
        note: manualNote.trim() || null,
      });
      setManualHours("");
      setManualMinutes("30");
      setManualNote("");
      await loadTask();
    } catch (err) {
      setTimeError(err instanceof ApiError ? err.message : "Could not log time.");
    } finally {
      setSavingTime(false);
    }
  };

  const handleDeleteEntry = async (entryId: number) => {
    if (!confirm("Delete this time log and its screenshots?")) return;
    await taskTimeApi.deleteEntry(entryId);
    await loadTask();
  };

  const handleDeleteShot = async (shotId: number) => {
    if (!confirm("Delete this desktop screenshot?")) return;
    await taskTimeApi.deleteScreenshot(shotId);
    if (previewShot?.id === shotId) setPreviewShot(null);
    await loadTask();
  };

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

            {/* Time Tracking (Timer / Manual) & Work Screenshots */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-white/[0.02]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#5b4ee4]" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                    Time Tracker &amp; Work Proof
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300">
                    {formatShortDuration(totalDisplaySeconds)}
                  </span>
                </div>

                {task.can_track_time !== false && (
                  <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px] dark:border-slate-700 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setTimeMode("timer")}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        timeMode === "timer" ? "bg-[#5b4ee4] text-white" : "text-slate-500"
                      }`}
                    >
                      Timer
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeMode("manual")}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        timeMode === "manual" ? "bg-[#5b4ee4] text-white" : "text-slate-500"
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                )}
              </div>

              {timeMode === "timer" && task.can_track_time !== false && (
                <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-[#131929]">
                  {isTrackingThisTask ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-600" />
                        </span>
                        <span className="font-mono text-base font-bold text-[#5b4ee4] dark:text-indigo-300">
                          {formatHMS(elapsedSeconds)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            snapshotDue && !hasElectronDesktop
                              ? "animate-pulse bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                              : lastScreenshotAt
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {snapshotDue && !hasElectronDesktop
                            ? "Snapshot Due!"
                            : hasElectronDesktop
                              ? "Auto Snapshots ON"
                              : "One-Shot Snapshots"}
                          {nextCaptureInSeconds !== null && nextCaptureInSeconds > 0 && !snapshotDue
                            ? ` (${formatHMS(nextCaptureInSeconds).slice(3)})`
                            : ""}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={trackerBusy}
                          onClick={() => void captureNow().then(() => loadTask())}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            snapshotDue && !hasElectronDesktop
                              ? "bg-amber-500 text-white"
                              : "border border-indigo-200 bg-indigo-50/70 text-[#5b4ee4] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                          }`}
                        >
                          <Camera className="h-3 w-3" /> {snapshotDue ? "Snap Due" : "Snap"}
                        </button>
                        <button
                          type="button"
                          disabled={trackerBusy}
                          onClick={() => void handleStopTimer()}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white"
                        >
                          <Square className="h-2.5 w-2.5 fill-current" /> Stop
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={timerNote}
                          onChange={(e) => setTimerNote(e.target.value)}
                          placeholder="What are you working on?"
                          className="h-8 flex-1 rounded-lg border border-slate-200 bg-transparent px-2.5 text-xs dark:border-slate-700"
                        />
                        <button
                          type="button"
                          disabled={trackerBusy}
                          onClick={() => void handleStartTimer()}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#5b4ee4] px-3 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          <Play className="h-3 w-3 fill-current" /> Start Timer
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                        <label className="flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={captureEnabled}
                            onChange={(e) => setCaptureEnabled(e.target.checked)}
                            className="h-3 w-3 rounded text-[#5b4ee4]"
                          />
                          <span>
                            {hasElectronDesktop
                              ? "Upwork-style automatic desktop snapshots"
                              : "Take desktop snapshot on start & interval reminder"}
                          </span>
                        </label>
                        {captureEnabled && (
                          <select
                            value={intervalMinutes}
                            onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                            className="h-6 rounded border border-slate-200 bg-white px-1.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                          >
                            <option value={1}>1 min</option>
                            <option value={3}>3 min</option>
                            <option value={5}>5 min</option>
                            <option value={10}>10 min</option>
                          </select>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {timeMode === "manual" && task.can_track_time !== false && (
                <form
                  onSubmit={(e) => void handleLogManualTime(e)}
                  className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-[#131929]"
                >
                  <div className="grid grid-cols-4 gap-2">
                    <input
                      type="number"
                      min={0}
                      max={240}
                      value={manualHours}
                      onChange={(e) => setManualHours(e.target.value)}
                      placeholder="Hrs"
                      className="h-8 rounded-lg border border-slate-200 bg-transparent px-2 text-xs dark:border-slate-700"
                    />
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={manualMinutes}
                      onChange={(e) => setManualMinutes(e.target.value)}
                      placeholder="Min"
                      className="h-8 rounded-lg border border-slate-200 bg-transparent px-2 text-xs dark:border-slate-700"
                    />
                    <input
                      type="text"
                      value={manualNote}
                      onChange={(e) => setManualNote(e.target.value)}
                      placeholder="Note..."
                      className="col-span-2 h-8 rounded-lg border border-slate-200 bg-transparent px-2.5 text-xs dark:border-slate-700"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingTime}
                      className="rounded-lg bg-[#5b4ee4] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                    >
                      {savingTime ? "Logging..." : "Log Time"}
                    </button>
                  </div>
                </form>
              )}

              {timeError && (
                <p className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                  {timeError}
                </p>
              )}

              {timeScreenshots.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Desktop Work Screenshots ({timeScreenshots.length})
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {timeScreenshots.map((shot) => (
                      <div
                        key={shot.id}
                        className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-900 dark:border-slate-700"
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewShot(shot)}
                          className="block w-full text-left"
                        >
                          <ProtectedImage
                            src={shot.image_url}
                            alt={shot.original_name}
                            className="aspect-video w-full object-cover"
                          />
                          <div className="bg-black/75 px-1.5 py-0.5 text-[9px] text-white">
                            {new Date(shot.captured_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteShot(shot.id)}
                          className="absolute right-1 top-1 hidden rounded bg-black/75 p-1 text-white hover:bg-rose-600 group-hover:block"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {timeEntries.length > 0 && (
                <div className="space-y-1.5">
                  {timeEntries.slice(0, 5).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-[#131929]"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase dark:bg-slate-800">
                          {entry.mode}
                        </span>
                        <span className="font-semibold">{entry.user?.name || "Member"}</span>
                        {entry.note && <span className="ml-1 text-slate-400">• {entry.note}</span>}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono font-bold">
                          {entry.is_running
                            ? formatHMS(elapsedSeconds)
                            : formatShortDuration(entry.duration_seconds)}
                        </span>
                        {!entry.is_running && task.can_track_time !== false && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteEntry(entry.id)}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

      {previewShot && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setPreviewShot(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0d111d] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-xs text-slate-300">
              <div>
                <span className="font-bold text-white">{previewShot.original_name}</span>
                <span className="ml-2 rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase">
                  {previewShot.capture_source}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewShot(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-black p-2">
              <ProtectedImage
                src={previewShot.image_url}
                alt={previewShot.original_name}
                className="mx-auto max-h-[70vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
