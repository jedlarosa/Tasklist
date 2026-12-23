import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Avatar } from '../UI/Avatar';
import { formatHMS, formatShortDuration, useTimeTracker } from '../../lib/TimeTrackerContext';
import {
  IconArchive,
  IconCheckCircle,
  IconClock,
  IconClose,
  IconCopy,
  IconMessage,
  IconPaperclip,
  IconPlus,
  IconTrash,
} from '../Icons';

const PRIORITIES = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
];

export default function TaskDetailDrawer({
  taskId,
  statuses = [],
  workspaceMembers = [],
  tags: initialTags = [],
  currentUser,
  onClose,
  onTaskUpdated,
  onTaskCreated,
  onTaskDeleted,
}) {
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');
  const [availableTags, setAvailableTags] = useState(initialTags);
  const [newTagName, setNewTagName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [timeMode, setTimeMode] = useState('timer');
  const [manualHours, setManualHours] = useState('');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualNote, setManualNote] = useState('');
  const [timerNote, setTimerNote] = useState('');
  const [savingTime, setSavingTime] = useState(false);
  const [timeError, setTimeError] = useState('');
  const [previewShot, setPreviewShot] = useState(null);

  const {
    activeTimer,
    elapsedSeconds,
    captureEnabled,
    setCaptureEnabled,
    intervalMinutes,
    setIntervalMinutes,
    captureStatus,
    snapshotDue,
    lastScreenshotAt,
    nextCaptureInSeconds,
    hasElectronDesktop,
    syncVersion,
    busy: trackerBusy,
    startTimer,
    stopTimer,
    captureNow,
    uploadScreenshotFile,
  } = useTimeTracker();

  useEffect(() => {
    setAvailableTags(initialTags);
  }, [initialTags]);

  useEffect(() => {
    if (!taskId || !activeTimer?.is_running || activeTimer?.task_id !== taskId) return undefined;
    const onPaste = (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type.startsWith('image/'));
      const file = imgItem?.getAsFile();
      if (file) {
        e.preventDefault();
        void uploadScreenshotFile(file).then(() => loadTask({ silent: true, notifyParent: true }));
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [taskId, activeTimer?.is_running, activeTimer?.task_id, uploadScreenshotFile]);

  const loadTask = useCallback(async ({ silent = false, notifyParent = false } = {}) => {
    if (!taskId) return;
    if (!silent) setLoading(true);
    try {
      const res = await axios.get(`/api/tasks/${taskId}`);
      const data = res.data.data;
      setTask(data);
      if (!silent) {
        setTitle(data.title || '');
        setDescription(data.description || '');
      }
      if (notifyParent) {
        onTaskUpdated?.(data);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void loadTask();
  }, [loadTask]);

  useEffect(() => {
    if (taskId && syncVersion > 0) {
      void loadTask({ silent: true, notifyParent: true });
    }
  }, [taskId, syncVersion, loadTask]);

  useEffect(() => {
    if (!taskId) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [taskId, onClose]);

  if (!taskId) return null;

  const updateField = async (payload) => {
    const res = await axios.put(`/api/tasks/${task.id}`, payload);
    const updated = { ...task, ...res.data.data };
    setTask(updated);
    onTaskUpdated?.(updated);
  };

  const changeStatus = async (statusId) => {
    const res = await axios.patch(`/api/tasks/${task.id}/status`, { status_id: Number(statusId) });
    const updated = { ...task, ...res.data.data };
    setTask(updated);
    onTaskUpdated?.(updated);
  };

  const toggleComplete = async () => {
    const doneStatus = statuses.find((s) => s.is_completed);
    const todoStatus = statuses.find((s) => s.is_default) || statuses[0];
    const target = task.completed_at ? todoStatus : doneStatus;
    if (target) await changeStatus(target.id);
  };

  const changePriority = async (priority) => {
    const res = await axios.patch(`/api/tasks/${task.id}/priority`, { priority });
    const updated = { ...task, ...res.data.data };
    setTask(updated);
    onTaskUpdated?.(updated);
  };

  const toggleAssignee = async (userId) => {
    const currentIds = (task.assignees || []).map((u) => u.id);
    const nextIds = currentIds.includes(userId)
      ? currentIds.filter((id) => id !== userId)
      : [...currentIds, userId];
    const res = await axios.put(`/api/tasks/${task.id}/assignees`, { assignee_ids: nextIds });
    const updated = { ...task, ...res.data.data };
    setTask(updated);
    onTaskUpdated?.(updated);
  };

  const toggleTag = async (tagId) => {
    const currentIds = (task.tags || []).map((t) => t.id);
    const nextIds = currentIds.includes(tagId)
      ? currentIds.filter((id) => id !== tagId)
      : [...currentIds, tagId];
    await updateField({ tag_ids: nextIds });
  };

  const createInlineTag = async (e) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const res = await axios.post('/api/tags', { name: newTagName.trim(), color: '#5b4ee4' });
    const createdTag = res.data.data;
    if (!availableTags.some((t) => t.id === createdTag.id)) {
      setAvailableTags((prev) => [...prev, createdTag]);
    }
    const currentIds = (task.tags || []).map((t) => t.id);
    if (!currentIds.includes(createdTag.id)) {
      await updateField({ tag_ids: [...currentIds, createdTag.id] });
    }
    setNewTagName('');
  };

  const addSubtask = async (e) => {
    e.preventDefault();
    if (!subtaskTitle.trim()) return;
    await axios.post(`/api/tasks/${task.id}/subtasks`, { title: subtaskTitle.trim() });
    setSubtaskTitle('');
    await loadTask();
    onTaskUpdated?.(task);
  };

  const toggleSubtaskStatus = async (sub) => {
    const doneStatus = statuses.find((s) => s.is_completed);
    const todoStatus = statuses.find((s) => s.is_default) || statuses[0];
    const targetStatus = sub.completed_at ? todoStatus : doneStatus;
    if (!targetStatus) return;
    await axios.patch(`/api/tasks/${sub.id}/status`, { status_id: targetStatus.id });
    await loadTask();
  };

  const addComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    await axios.post(`/api/tasks/${task.id}/comments`, { body: commentBody.trim() });
    setCommentBody('');
    await loadTask();
  };

  const saveCommentEdit = async (commentId) => {
    if (!editingCommentBody.trim()) return;
    await axios.put(`/api/comments/${commentId}`, { body: editingCommentBody.trim() });
    setEditingCommentId(null);
    setEditingCommentBody('');
    await loadTask();
  };

  const deleteComment = async (commentId) => {
    await axios.delete(`/api/comments/${commentId}`);
    await loadTask();
  };

  const uploadAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await axios.post(`/api/tasks/${task.id}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await loadTask();
    } finally {
      setUploading(false);
    }
  };

  const deleteAttachment = async (attachmentId) => {
    await axios.delete(`/api/attachments/${attachmentId}`);
    await loadTask();
  };

  const duplicateTask = async () => {
    const res = await axios.post(`/api/tasks/${task.id}/duplicate`);
    onTaskCreated?.(res.data.data);
  };

  const archiveTask = async () => {
    await axios.put(`/api/tasks/${task.id}`, { is_archived: true });
    onTaskDeleted?.(task.id);
    onClose();
  };

  const deleteTask = async () => {
    if (!confirm('Delete this task permanently?')) return;
    await axios.delete(`/api/tasks/${task.id}`);
    onTaskDeleted?.(task.id);
    onClose();
  };

  const handleStartTaskTimer = async () => {
    setTimeError('');
    try {
      await startTimer(task.id, {
        note: timerNote.trim() || undefined,
        enableScreenshots: captureEnabled,
        intervalMins: intervalMinutes,
      });
      setTimerNote('');
      await loadTask({ silent: true, notifyParent: true });
    } catch (err) {
      setTimeError(err?.response?.data?.message || 'Could not start timer.');
    }
  };

  const handleStopTaskTimer = async () => {
    setTimeError('');
    try {
      await stopTimer();
      await loadTask({ silent: true, notifyParent: true });
    } catch (err) {
      setTimeError(err?.response?.data?.message || 'Could not stop timer.');
    }
  };

  const handleLogManualTime = async (e) => {
    e.preventDefault();
    const totalMinutes = (Number(manualHours || 0) * 60) + Number(manualMinutes || 0);
    if (totalMinutes < 1) {
      setTimeError('Enter at least 1 minute to log.');
      return;
    }
    setSavingTime(true);
    setTimeError('');
    try {
      await axios.post(`/api/tasks/${task.id}/time-entries/manual`, {
        duration_minutes: totalMinutes,
        note: manualNote.trim() || null,
      });
      setManualHours('');
      setManualMinutes('30');
      setManualNote('');
      await loadTask({ silent: true, notifyParent: true });
    } catch (err) {
      setTimeError(err?.response?.data?.message || 'Could not log manual time.');
    } finally {
      setSavingTime(false);
    }
  };

  const handleDeleteTimeEntry = async (entryId) => {
    if (!confirm('Delete this time log and any screenshots recorded in this session?')) return;
    await axios.delete(`/api/time-entries/${entryId}`);
    await loadTask({ silent: true });
  };

  const handleDeleteScreenshot = async (shotId) => {
    if (!confirm('Delete this desktop screenshot?')) return;
    await axios.delete(`/api/time-screenshots/${shotId}`);
    if (previewShot?.id === shotId) setPreviewShot(null);
    await loadTask({ silent: true });
  };

  const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
  const completedSubtasks = subtasks.filter((s) => s.completed_at).length;
  const timeEntries = Array.isArray(task?.time_entries) ? task.time_entries : [];
  const timeScreenshots = Array.isArray(task?.time_screenshots) ? task.time_screenshots : [];
  const isTrackingThisTask = Boolean(activeTimer?.is_running && activeTimer?.task_id === task?.id);
  const completedSeconds = timeEntries
    .filter((entry) => !entry.is_running)
    .reduce((sum, entry) => sum + (entry.duration_seconds || 0), 0);
  const totalDisplaySeconds = completedSeconds + (isTrackingThisTask ? elapsedSeconds : 0);

  return (
    <div
      className="fixed inset-0 z-999999 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f1422]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {task?.project && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: task.project.color }} />
                {task.project.name}
              </span>
            )}
            {task?.list && (
              <>
                <span>/</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {task.list.name}
                </span>
              </>
            )}
            {task && <span className="text-[11px] text-slate-400">#{task.id}</span>}
          </div>

          <div className="flex items-center gap-1.5">
            {task && (
              <>
                <button
                  type="button"
                  onClick={toggleComplete}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    task.completed_at
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <IconCheckCircle className="h-3.5 w-3.5" />
                  {task.completed_at ? 'Completed' : 'Mark Complete'}
                </button>
                <button
                  type="button"
                  onClick={duplicateTask}
                  title="Duplicate task"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <IconCopy className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={archiveTask}
                  title="Archive task"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <IconArchive className="h-3.5 w-3.5" /> Archive
                </button>
                <button
                  type="button"
                  onClick={deleteTask}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  title="Delete task"
                >
                  <IconTrash className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <IconClose className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Two-Pane Body */}
        {loading || !task ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">Loading task details...</div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
            {/* Left Primary Pane */}
            <div className="custom-scrollbar space-y-6 overflow-y-auto p-6 lg:col-span-7 lg:border-r lg:border-slate-100 dark:lg:border-slate-800">
              {/* Status + Title */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <select
                    value={task.status_id || ''}
                    onChange={(e) => changeStatus(e.target.value)}
                    className="h-7 cursor-pointer rounded-md border-0 px-2.5 text-[11px] font-bold uppercase tracking-wider text-white focus:outline-hidden"
                    style={{ backgroundColor: task.status?.color || '#64748b' }}
                  >
                    {statuses.map((s) => (
                      <option key={s.id} value={s.id} className="bg-white text-slate-900">
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => title.trim() && title !== task.title && updateField({ title: title.trim() })}
                  className="w-full rounded-xl border border-transparent bg-transparent text-xl font-bold text-slate-900 focus:border-slate-300 focus:px-2.5 focus:py-1 focus:outline-hidden dark:text-white dark:focus:border-slate-700"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Description
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={() => description !== (task.description || '') && updateField({ description })}
                  placeholder="Write task context, requirements, or acceptance criteria..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/40 p-3 text-sm text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-hidden dark:border-slate-800 dark:bg-white/[0.02] dark:text-slate-200"
                />
              </div>

              {/* Subtasks */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Subtasks ({completedSubtasks}/{subtasks.length})
                  </label>
                </div>
                {subtasks.length > 0 && (
                  <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.round((completedSubtasks / subtasks.length) * 100)}%` }}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  {subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <label className="flex cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={Boolean(sub.completed_at)}
                          onChange={() => toggleSubtaskStatus(sub)}
                          className="h-4 w-4 rounded border-slate-300 text-[#5b4ee4]"
                        />
                        <span className={sub.completed_at ? 'line-through text-slate-400' : 'font-medium text-slate-800 dark:text-slate-200'}>
                          {sub.title}
                        </span>
                      </label>
                      <span className="text-[11px] text-slate-400">{sub.status?.name}</span>
                    </div>
                  ))}
                </div>
                <form onSubmit={addSubtask} className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={subtaskTitle}
                    onChange={(e) => setSubtaskTitle(e.target.value)}
                    placeholder="Add subtask..."
                    className="h-9 flex-1 rounded-xl border border-slate-200 bg-transparent px-3 text-xs text-slate-800 focus:border-indigo-400 focus:outline-hidden dark:border-slate-700 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-[#5b4ee4] dark:hover:bg-[#4c3fd3]"
                  >
                    <IconPlus className="h-3.5 w-3.5" /> Add
                  </button>
                </form>
              </div>

              {/* Time Tracking (Timer + Manual) & Desktop Work Screenshots */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-white/[0.02]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <IconClock className="h-4 w-4 text-[#5b4ee4]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                      Time Tracker &amp; Work Proof
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300">
                      {formatShortDuration(totalDisplaySeconds)} tracked
                    </span>
                  </div>

                  {task.can_track_time !== false && (
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => setTimeMode('timer')}
                        className={`rounded-md px-2.5 py-1 font-semibold ${
                          timeMode === 'timer' ? 'bg-[#5b4ee4] text-white' : 'text-slate-500'
                        }`}
                      >
                        Live Timer
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimeMode('manual')}
                        className={`rounded-md px-2.5 py-1 font-semibold ${
                          timeMode === 'manual' ? 'bg-[#5b4ee4] text-white' : 'text-slate-500'
                        }`}
                      >
                        + Manual Time
                      </button>
                    </div>
                  )}
                </div>

                {timeMode === 'timer' && task.can_track_time !== false && (
                  <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-[#131929]">
                    {isTrackingThisTask ? (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="relative flex h-2.5 w-2.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-600" />
                            </span>
                            <span className="font-mono text-lg font-bold text-[#5b4ee4] dark:text-indigo-300">
                              {formatHMS(elapsedSeconds)}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                snapshotDue && !hasElectronDesktop
                                  ? 'animate-pulse bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  : lastScreenshotAt
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {snapshotDue && !hasElectronDesktop
                                ? 'Snapshot Due!'
                                : lastScreenshotAt
                                  ? `Snapped ${new Date(lastScreenshotAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                  : hasElectronDesktop
                                    ? 'Auto Snapshots ON'
                                    : 'One-Shot Snapshots'}
                              {nextCaptureInSeconds > 0 && !snapshotDue
                                ? ` (${formatHMS(nextCaptureInSeconds).slice(3)})`
                                : ''}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={trackerBusy}
                              onClick={() =>
                                void captureNow().then(() => loadTask({ silent: true, notifyParent: true }))
                              }
                              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                                snapshotDue && !hasElectronDesktop
                                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                                  : 'border border-indigo-200 bg-indigo-50/70 text-[#5b4ee4] hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                              }`}
                            >
                              {snapshotDue ? 'Take Snapshot Now' : 'Snap Desktop'}
                            </button>
                            <label className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:text-slate-300">
                              + Image
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    void uploadScreenshotFile(f).then(() =>
                                      loadTask({ silent: true, notifyParent: true })
                                    );
                                  }
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              disabled={trackerBusy}
                              onClick={handleStopTaskTimer}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700"
                            >
                              Stop
                            </button>
                          </div>
                        </div>

                        {!hasElectronDesktop && (
                          <p className="text-[10px] text-slate-400">
                            Snapshots close the capture stream right after each still photo (no video recording). You can also press <kbd className="rounded border border-slate-300 px-1 dark:border-slate-700">Ctrl+V</kbd> to paste a screenshot anytime.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={timerNote}
                            onChange={(e) => setTimerNote(e.target.value)}
                            placeholder="What are you working on? (optional note)"
                            className="h-9 min-w-[180px] flex-1 rounded-xl border border-slate-200 bg-transparent px-3 text-xs text-slate-800 dark:border-slate-700 dark:text-white"
                          />
                          <button
                            type="button"
                            disabled={trackerBusy}
                            onClick={handleStartTaskTimer}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
                          >
                            <IconClock className="h-3.5 w-3.5" /> Start Work Timer
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={captureEnabled}
                              onChange={(e) => setCaptureEnabled(e.target.checked)}
                              className="h-3.5 w-3.5 rounded text-[#5b4ee4]"
                            />
                            <span>
                              {hasElectronDesktop
                                ? 'Upwork-style automatic desktop snapshots while timer runs'
                                : 'Take desktop screenshot snapshot on timer start & schedule reminder'}
                            </span>
                          </label>
                          {captureEnabled && (
                            <select
                              value={intervalMinutes}
                              onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                              className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                              <option value={1}>Every 1 min</option>
                              <option value={3}>Every 3 min</option>
                              <option value={5}>Every 5 min</option>
                              <option value={10}>Every 10 min</option>
                            </select>
                          )}
                        </div>
                        {captureStatus === 'denied' && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400">
                            Last screen snapshot prompt was dismissed — click &ldquo;Snap Desktop&rdquo; or paste an image with Ctrl+V while tracking.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {timeMode === 'manual' && task.can_track_time !== false && (
                  <form
                    onSubmit={handleLogManualTime}
                    className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-[#131929]"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[10px] font-semibold text-slate-400">Hours</label>
                        <input
                          type="number"
                          min={0}
                          max={240}
                          value={manualHours}
                          onChange={(e) => setManualHours(e.target.value)}
                          placeholder="0"
                          className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-2.5 text-xs dark:border-slate-700 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[10px] font-semibold text-slate-400">Minutes</label>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          value={manualMinutes}
                          onChange={(e) => setManualMinutes(e.target.value)}
                          placeholder="30"
                          className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-2.5 text-xs dark:border-slate-700 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className="mb-1 block text-[10px] font-semibold text-slate-400">Work Note</label>
                        <input
                          type="text"
                          value={manualNote}
                          onChange={(e) => setManualNote(e.target.value)}
                          placeholder="What did you complete?"
                          className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700 dark:text-white"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingTime}
                        className="rounded-xl bg-[#5b4ee4] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
                      >
                        {savingTime ? 'Logging...' : 'Log Manual Time'}
                      </button>
                    </div>
                  </form>
                )}

                {timeError && (
                  <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                    {timeError}
                  </p>
                )}

                {/* Desktop Work Screenshots Strip */}
                {timeScreenshots.length > 0 && (
                  <div className="mt-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>Desktop Work Screenshots ({timeScreenshots.length})</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {timeScreenshots.map((shot) => (
                        <div
                          key={shot.id}
                          className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-700"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewShot(shot)}
                            className="block w-full text-left"
                          >
                            <img
                              src={shot.image_url}
                              alt={shot.original_name}
                              className="aspect-video w-full object-cover transition group-hover:scale-105"
                            />
                            <div className="bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                              {shot.captured_at ? new Date(shot.captured_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteScreenshot(shot.id)}
                            title="Delete screenshot"
                            className="absolute right-1 top-1 hidden rounded-md bg-black/75 p-1 text-white hover:bg-rose-600 group-hover:block"
                          >
                            <IconTrash className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Time Entries History */}
                {timeEntries.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {timeEntries.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131929]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                entry.mode === 'timer'
                                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {entry.mode}
                            </span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {entry.user?.name || 'Member'}
                            </span>
                            {entry.note && (
                              <span className="truncate text-slate-500 dark:text-slate-400">• {entry.note}</span>
                            )}
                          </div>
                          <span className="block text-[10px] text-slate-400">
                            {entry.started_at ? new Date(entry.started_at).toLocaleString() : ''}
                            {entry.screenshots?.length > 0 ? ` • ${entry.screenshots.length} screenshot(s)` : ''}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                            {entry.is_running
                              ? formatHMS(elapsedSeconds)
                              : formatShortDuration(entry.duration_seconds)}
                          </span>
                          {!entry.is_running && task.can_track_time !== false && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteTimeEntry(entry.id)}
                              className="text-slate-400 hover:text-rose-500"
                              title="Delete time entry"
                            >
                              <IconTrash className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Attachments */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <IconPaperclip className="h-3.5 w-3.5" /> Attachments ({task.attachments?.length || 0})
                  </label>
                  <label className="cursor-pointer text-xs font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                    {uploading ? 'Uploading...' : '+ Upload file'}
                    <input type="file" className="hidden" onChange={uploadAttachment} disabled={uploading} />
                  </label>
                </div>
                <div className="space-y-1.5">
                  {(task.attachments || []).map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <a
                        href={att.download_url}
                        className="truncate font-medium text-[#5b4ee4] hover:underline dark:text-indigo-400"
                        target="_blank"
                        rel="noreferrer"
                      >
                        {att.original_name}
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteAttachment(att.id)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <IconTrash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Metadata & Collaboration Pane */}
            <div className="custom-scrollbar flex flex-col justify-between space-y-6 overflow-y-auto bg-slate-50/50 p-6 lg:col-span-5 dark:bg-white/[0.015]">
              <div className="space-y-5">
                {/* Properties Grid */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-[#131929]">
                  {(task.project?.lists || []).length > 0 && (
                    <div className="col-span-2">
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">List</label>
                      <select
                        value={task.task_list_id || ''}
                        onChange={(e) => updateField({ task_list_id: Number(e.target.value) })}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        {task.project.lists.map((l) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Priority</label>
                    <select
                      value={task.priority}
                      onChange={(e) => changePriority(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Due Date</label>
                    <input
                      type="date"
                      value={task.due_date || ''}
                      onChange={(e) => updateField({ due_date: e.target.value || null })}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs text-slate-800 dark:border-slate-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Start Date</label>
                    <input
                      type="date"
                      value={task.start_date || ''}
                      onChange={(e) => updateField({ start_date: e.target.value || null })}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs text-slate-800 dark:border-slate-700 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Est. m</label>
                      <input
                        type="number"
                        min={0}
                        defaultValue={task.estimated_minutes ?? ''}
                        onBlur={(e) => updateField({ estimated_minutes: e.target.value ? Number(e.target.value) : null })}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs dark:border-slate-700 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Act. m</label>
                      <input
                        key={`act-${task.id}-${task.actual_minutes ?? ''}`}
                        type="number"
                        min={0}
                        defaultValue={task.actual_minutes ?? ''}
                        onBlur={(e) => updateField({ actual_minutes: e.target.value ? Number(e.target.value) : null })}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs dark:border-slate-700 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Assignees */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Assignees
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {workspaceMembers.map((member) => {
                      const active = (task.assignees || []).some((a) => a.id === member.id);
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => toggleAssignee(member.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                          }`}
                        >
                          <Avatar user={member} size="xs" />
                          {member.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Tags
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {availableTags.map((tag) => {
                      const active = (task.tags || []).some((t) => t.id === tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleTag(tag.id)}
                          className={`rounded-md px-2 py-0.5 text-xs font-semibold transition ${
                            active ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900' : 'opacity-60 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                    <form onSubmit={createInlineTag} className="inline-flex">
                      <input
                        type="text"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        placeholder="+ Tag"
                        className="h-6 w-20 rounded-md border border-dashed border-slate-300 bg-transparent px-2 text-[11px] focus:border-indigo-400 focus:outline-hidden dark:border-slate-700 dark:text-white"
                      />
                    </form>
                  </div>
                </div>

                {/* Comments */}
                <div>
                  <label className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <IconMessage className="h-3.5 w-3.5" /> Comments ({task.comments?.length || 0})
                  </label>
                  <form onSubmit={addComment} className="mb-3 flex gap-2">
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Comment or @mention..."
                      className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-indigo-400 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#5b4ee4] px-3 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
                    >
                      Send
                    </button>
                  </form>
                  <div className="space-y-2.5">
                    {(task.comments || []).map((c) => (
                      <div key={c.id} className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs dark:border-slate-800 dark:bg-[#131929]">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900 dark:text-white">{c.user?.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-400">
                              {new Date(c.created_at).toLocaleString()}
                              {c.edited_at ? ' (edited)' : ''}
                            </span>
                            {currentUser?.id === c.user?.id && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(c.id);
                                    setEditingCommentBody(c.body);
                                  }}
                                  className="text-[11px] font-medium text-[#5b4ee4] hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteComment(c.id)}
                                  className="text-slate-400 hover:text-rose-500"
                                >
                                  <IconTrash className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {editingCommentId === c.id ? (
                          <div className="mt-2 flex gap-1.5">
                            <input
                              type="text"
                              value={editingCommentBody}
                              onChange={(e) => setEditingCommentBody(e.target.value)}
                              className="h-8 flex-1 rounded-lg border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => saveCommentEdit(c.id)}
                              className="rounded-lg bg-[#5b4ee4] px-2.5 text-[11px] font-semibold text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCommentId(null)}
                              className="rounded-lg border border-slate-300 px-2 text-[11px] dark:border-slate-700"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{c.body}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Activity Timeline */}
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Activity
                  </label>
                  <div className="space-y-2 border-l-2 border-slate-200 pl-3 dark:border-slate-800">
                    {(task.activities || []).map((act) => (
                      <div key={act.id} className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{act.user?.name || 'System'}</span>{' '}
                        {act.description}
                        <span className="block text-[10px] text-slate-400">{new Date(act.created_at).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {previewShot && (
        <div
          className="fixed inset-0 z-[1000000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setPreviewShot(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0d111d] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-xs text-slate-300">
              <div>
                <span className="font-bold text-white">{previewShot.original_name}</span>
                <span className="ml-2 rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase">
                  {previewShot.capture_source}
                </span>
                {previewShot.captured_at && (
                  <span className="ml-2 text-slate-400">
                    {new Date(previewShot.captured_at).toLocaleString()}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewShot(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto bg-black p-2">
              <img
                src={previewShot.image_url}
                alt={previewShot.original_name}
                className="mx-auto max-h-[72vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
