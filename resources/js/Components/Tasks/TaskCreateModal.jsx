import { useEffect, useState } from 'react';
import axios from 'axios';
import Modal from '../UI/Modal';
import { Avatar } from '../UI/Avatar';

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
  tags = [],
  onCreated,
}) {
  const [projectId, setProjectId] = useState('');
  const [listId, setListId] = useState('');
  const [statusId, setStatusId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [assigneeIds, setAssigneeIds] = useState([]);
  const [tagIds, setTagIds] = useState([]);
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
    setStartDate('');
    setEstimatedMinutes('');
    setTagIds([]);
    setError('');
  }, [isOpen, defaultProjectId, defaultListId, defaultStatusId, defaultDueDate, projects, statuses]);

  const selectedProject = projects.find((p) => Number(p.id) === Number(projectId)) || projects[0] || null;
  const availableLists = selectedProject?.lists || [];

  const handleProjectChange = (nextProjectId) => {
    setProjectId(nextProjectId);
    const proj = projects.find((p) => Number(p.id) === Number(nextProjectId));
    setListId(proj?.lists?.[0]?.id ? String(proj.lists[0].id) : '');
  };

  const toggleItem = (setter, id) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
        start_date: startDate || null,
        due_date: dueDate || null,
        estimated_minutes: estimatedMinutes ? Number(estimatedMinutes) : null,
        assignee_ids: assigneeIds,
        tag_ids: tagIds,
      });
      onCreated?.(res.data.data);
      setTitle('');
      setDescription('');
      setAssigneeIds([]);
      setTagIds([]);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Task"
      subtitle="Add a deliverable to a project list and assign teammates."
      maxWidth="max-w-xl"
    >
      {error && (
        <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Task Name *</label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Implement OAuth SSO callback..."
            className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Project</label>
            <select
              value={projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">List *</label>
            <select
              required
              value={listId}
              onChange={(e) => setListId(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {availableLists.length === 0 && <option value="">No lists in project</option>}
              {availableLists.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Status</label>
            <select
              value={statusId}
              onChange={(e) => setStatusId(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-2 text-xs text-slate-800 dark:border-slate-700 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-300 bg-transparent px-2 text-xs text-slate-800 dark:border-slate-700 dark:text-white"
            />
          </div>
        </div>

        {workspaceMembers.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Assignees</label>
            <div className="flex flex-wrap gap-1.5">
              {workspaceMembers.map((m) => {
                const selected = assigneeIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleItem(setAssigneeIds, m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Avatar user={m} size="xs" />
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tags.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">Tags</label>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const selected = tagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleItem(setTagIds, tag.id)}
                    className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                      selected ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900' : 'opacity-65 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Acceptance criteria, links, or notes..."
            className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-xs text-slate-800 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-medium text-slate-500">Est. mins</label>
            <input
              type="number"
              min={0}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              placeholder="60"
              className="h-8 w-20 rounded-lg border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700 dark:text-white"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
