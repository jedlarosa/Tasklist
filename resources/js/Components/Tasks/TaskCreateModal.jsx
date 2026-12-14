import { useEffect, useState } from 'react';
import axios from 'axios';

export default function TaskCreateModal({
  isOpen,
  onClose,
  projects = [],
  defaultProjectId = null,
  defaultListId = null,
  defaultStatusId = null,
  defaultDueDate = '',
  statuses = [],
  workspaceMembers = [],
  onCreated,
}) {
  const [projectId, setProjectId] = useState('');
  const [listId, setListId] = useState('');
  const [statusId, setStatusId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [dueDate, setDueDate] = useState('');
  const [assigneeIds, setAssigneeIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const proj = projects.find((p) => Number(p.id) === Number(defaultProjectId)) || projects[0] || null;
    setProjectId(proj?.id ? String(proj.id) : '');
    setListId(
      defaultListId
        ? String(defaultListId)
        : proj?.lists?.[0]?.id
          ? String(proj.lists[0].id)
          : ''
    );
    setStatusId(
      defaultStatusId
        ? String(defaultStatusId)
        : statuses[0]?.id
          ? String(statuses[0].id)
          : ''
    );
    setDueDate(defaultDueDate || '');
    setError('');
  }, [isOpen, defaultProjectId, defaultListId, defaultStatusId, defaultDueDate, projects, statuses]);

  if (!isOpen) return null;

  const selectedProject = projects.find((p) => Number(p.id) === Number(projectId)) || projects[0] || null;
  const availableLists = selectedProject?.lists || [];

  const handleProjectChange = (nextProjectId) => {
    setProjectId(nextProjectId);
    const proj = projects.find((p) => Number(p.id) === Number(nextProjectId));
    setListId(proj?.lists?.[0]?.id ? String(proj.lists[0].id) : '');
  };

  const toggleAssignee = (uid) => {
    setAssigneeIds((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !listId) {
      setError('Please select a project list and enter a task title.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await axios.post('/api/tasks', {
        task_list_id: Number(listId),
        status_id: statusId ? Number(statusId) : undefined,
        title: title.trim(),
        description: description || null,
        priority,
        due_date: dueDate || null,
        assignee_ids: assigneeIds,
      });
      onCreated?.(res.data.data);
      setTitle('');
      setDescription('');
      setAssigneeIds([]);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-999999 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-[#111827]">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Create Task</h3>
        {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-500/10 dark:text-red-400">{error}</p>}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Title *</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be delivered?"
              className="h-10 w-full rounded-xl border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Project</label>
              <select
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">List *</label>
              <select
                required
                value={listId}
                onChange={(e) => setListId(e.target.value)}
                className="h-10 w-full rounded-xl border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {availableLists.length === 0 && <option value="">No lists in project</option>}
                {availableLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Status</label>
              <select
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
                className="h-10 w-full rounded-xl border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="h-10 w-full rounded-xl border border-gray-300 bg-white px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:text-white"
              />
            </div>
          </div>

          {workspaceMembers.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-600 dark:text-gray-400">Assignees</label>
              <div className="flex flex-wrap gap-1.5">
                {workspaceMembers.map((m) => {
                  const selected = assigneeIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleAssignee(m.id)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        selected
                          ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400'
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
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional acceptance criteria or notes..."
              className="w-full rounded-xl border border-gray-300 bg-transparent p-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
