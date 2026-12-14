import { useEffect, useState } from 'react';
import axios from 'axios';
import { IconClose, IconMessage, IconPaperclip, IconPlus, IconTrash } from '../Icons';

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

  useEffect(() => {
    setAvailableTags(initialTags);
  }, [initialTags]);

  const loadTask = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await axios.get(`/api/tasks/${taskId}`);
      const data = res.data.data;
      setTask(data);
      setTitle(data.title || '');
      setDescription(data.description || '');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
  }, [taskId]);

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
    const res = await axios.post('/api/tags', { name: newTagName.trim(), color: '#465fff' });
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

  return (
    <div className="fixed inset-0 z-999999 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl dark:border-l dark:border-gray-800 dark:bg-[#0f172a]">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            {task?.project && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-gray-700 dark:text-gray-200">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: task.project.color }} />
                {task.project.name}
              </span>
            )}
            {task?.list && (
              <>
                <span>/</span>
                <span>{task.list.name}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {task && (
              <>
                <button
                  type="button"
                  onClick={duplicateTask}
                  className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={archiveTask}
                  className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Archive
                </button>
                <button
                  type="button"
                  onClick={deleteTask}
                  className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                  title="Delete task"
                >
                  <IconTrash />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
            >
              <IconClose className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        {loading || !task ? (
          <div className="flex flex-1 items-center justify-center text-sm text-gray-500">Loading task...</div>
        ) : (
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => title.trim() && title !== task.title && updateField({ title: title.trim() })}
                className="w-full rounded-xl border border-transparent bg-transparent text-xl font-bold text-gray-900 focus:border-gray-300 focus:px-2.5 focus:py-1 focus:outline-hidden dark:text-white dark:focus:border-gray-700"
              />
            </div>

            {/* Meta Grid */}
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-gray-200 bg-gray-50/70 p-4 sm:grid-cols-3 dark:border-gray-800 dark:bg-white/[0.02]">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Status</label>
                <select
                  value={task.status_id || ''}
                  onChange={(e) => changeStatus(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  {statuses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Priority</label>
                <select
                  value={task.priority}
                  onChange={(e) => changePriority(e.target.value)}
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Due Date</label>
                <input
                  type="date"
                  value={task.due_date || ''}
                  onChange={(e) => updateField({ due_date: e.target.value || null })}
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Start Date</label>
                <input
                  type="date"
                  value={task.start_date || ''}
                  onChange={(e) => updateField({ start_date: e.target.value || null })}
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Est. Minutes</label>
                <input
                  type="number"
                  min={0}
                  defaultValue={task.estimated_minutes ?? ''}
                  onBlur={(e) => updateField({ estimated_minutes: e.target.value ? Number(e.target.value) : null })}
                  placeholder="e.g. 120"
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Actual Minutes</label>
                <input
                  type="number"
                  min={0}
                  defaultValue={task.actual_minutes ?? ''}
                  onBlur={(e) => updateField({ actual_minutes: e.target.value ? Number(e.target.value) : null })}
                  placeholder="e.g. 90"
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
              </div>
            </div>

            {/* Assignees */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Assignees
              </label>
              <div className="flex flex-wrap gap-2">
                {workspaceMembers.map((member) => {
                  const active = (task.assignees || []).some((a) => a.id === member.id);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => toggleAssignee(member.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800'
                      }`}
                    >
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand-500 text-[10px] text-white">
                        {member.name?.charAt(0).toUpperCase()}
                      </span>
                      {member.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tags + Inline Create */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Tags
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {availableTags.map((tag) => {
                  const active = (task.tags || []).some((t) => t.id === tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        active ? 'ring-2 ring-brand-500 ring-offset-1 dark:ring-offset-gray-900' : 'opacity-60 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                    >
                      {tag.name}
                    </button>
                  );
                })}
                <form onSubmit={createInlineTag} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="+ New tag"
                    className="h-7 w-24 rounded-full border border-dashed border-gray-300 bg-transparent px-2.5 text-xs focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
                  />
                </form>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => description !== (task.description || '') && updateField({ description })}
                placeholder="Add task details..."
                className="w-full rounded-xl border border-gray-200 bg-transparent p-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-gray-200"
              />
            </div>

            {/* Subtasks */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Subtasks ({task.subtasks?.length || 0})
              </label>
              <div className="space-y-1.5">
                {(task.subtasks || []).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-800"
                  >
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(sub.completed_at)}
                        onChange={() => toggleSubtaskStatus(sub)}
                        className="h-4 w-4 rounded border-gray-300 text-brand-500"
                      />
                      <span className={sub.completed_at ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}>
                        {sub.title}
                      </span>
                    </label>
                    <span className="text-xs text-gray-400">{sub.status?.name}</span>
                  </div>
                ))}
              </div>
              <form onSubmit={addSubtask} className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Add a subtask..."
                  className="h-9 flex-1 rounded-xl border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-gray-900 px-3 text-xs font-medium text-white hover:bg-gray-800 dark:bg-brand-500 dark:hover:bg-brand-600"
                >
                  <IconPlus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
            </div>

            {/* Attachments */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <IconPaperclip className="h-3.5 w-3.5" /> Attachments ({task.attachments?.length || 0})
                </label>
                <label className="cursor-pointer text-xs font-semibold text-brand-500 hover:underline">
                  {uploading ? 'Uploading...' : '+ Upload file'}
                  <input type="file" className="hidden" onChange={uploadAttachment} disabled={uploading} />
                </label>
              </div>
              <div className="space-y-1.5">
                {(task.attachments || []).map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2 text-xs dark:border-gray-800"
                  >
                    <a
                      href={att.download_url}
                      className="truncate font-medium text-brand-500 hover:underline"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {att.original_name}
                    </a>
                    <button
                      type="button"
                      onClick={() => deleteAttachment(att.id)}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Comments */}
            <div>
              <label className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <IconMessage className="h-3.5 w-3.5" /> Comments ({task.comments?.length || 0})
              </label>
              <form onSubmit={addComment} className="mb-4 flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a comment... Use @username to mention"
                  className="h-10 flex-1 rounded-xl border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600"
                >
                  Post
                </button>
              </form>
              <div className="space-y-3">
                {(task.comments || []).map((c) => (
                  <div key={c.id} className="rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-800">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900 dark:text-white">{c.user?.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">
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
                              className="text-xs text-brand-500 hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteComment(c.id)}
                              className="text-gray-400 hover:text-red-500"
                            >
                              <IconTrash className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {editingCommentId === c.id ? (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={editingCommentBody}
                          onChange={(e) => setEditingCommentBody(e.target.value)}
                          className="h-9 flex-1 rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm dark:border-gray-700 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => saveCommentEdit(c.id)}
                          className="rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCommentId(null)}
                          className="rounded-lg border border-gray-300 px-2.5 text-xs dark:border-gray-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <p className="mt-1 whitespace-pre-wrap text-gray-700 dark:text-gray-300">{c.body}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Activity History */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Activity History
              </label>
              <div className="space-y-2 border-l-2 border-gray-200 pl-3 dark:border-gray-800">
                {(task.activities || []).map((act) => (
                  <div key={act.id} className="text-xs text-gray-600 dark:text-gray-400">
                    <span className="font-medium text-gray-900 dark:text-gray-200">{act.user?.name || 'System'}</span>{' '}
                    {act.description}
                    <span className="ml-2 text-[11px] text-gray-400">{new Date(act.created_at).toLocaleString()}</span>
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
