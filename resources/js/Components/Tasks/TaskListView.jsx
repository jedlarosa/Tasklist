import { Fragment, useMemo, useState } from 'react';
import axios from 'axios';
import { IconChevronDown, IconChevronRight, IconMessage, IconPlus, IconTrash } from '../Icons';

const PRIORITY_BADGE = {
  urgent: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  normal: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  low: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
};

export default function TaskListView({
  tasks = [],
  statuses = [],
  workspaceMembers = [],
  groupBy = 'none',
  sortBy = 'position',
  onSelectTask,
  onTaskUpdated,
  onTasksBulkUpdated,
  onOpenCreate,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [expandedIds, setExpandedIds] = useState([]);
  const [bulkStatusId, setBulkStatusId] = useState('');
  const [bulkAssigneeId, setBulkAssigneeId] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 25;

  const sortedTasks = useMemo(() => {
    const copy = [...tasks];
    copy.sort((a, b) => {
      if (sortBy === 'due_date') return (a.due_date || '9999').localeCompare(b.due_date || '9999');
      if (sortBy === 'priority') {
        const order = { urgent: 0, high: 1, normal: 2, low: 3 };
        return (order[a.priority] ?? 2) - (order[b.priority] ?? 2);
      }
      if (sortBy === 'created_at') return (b.created_at || '').localeCompare(a.created_at || '');
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      return (a.position ?? 0) - (b.position ?? 0);
    });
    return copy;
  }, [tasks, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedTasks.length / perPage));
  const paginatedTasks = sortedTasks.slice((page - 1) * perPage, page * perPage);

  const groupedTasks = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: null, items: paginatedTasks }];
    const map = new Map();
    for (const t of paginatedTasks) {
      let key = 'Other';
      if (groupBy === 'status') key = t.status?.name || 'No Status';
      else if (groupBy === 'priority') key = (t.priority || 'normal').toUpperCase();
      else if (groupBy === 'project') key = t.project?.name || 'No Project';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    }
    return Array.from(map.entries()).map(([key, items]) => ({ key, label: key, items }));
  }, [paginatedTasks, groupBy]);

  const toggleSelectAll = () => {
    if (selectedIds.length === paginatedTasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedTasks.map((t) => t.id));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleInlineStatus = async (task, statusId) => {
    const res = await axios.patch(`/api/tasks/${task.id}/status`, { status_id: Number(statusId) });
    onTaskUpdated?.(res.data.data);
  };

  const handleInlinePriority = async (task, priority) => {
    const res = await axios.patch(`/api/tasks/${task.id}/priority`, { priority });
    onTaskUpdated?.(res.data.data);
  };

  const runBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    if (action === 'delete' && !confirm(`Delete ${selectedIds.length} selected tasks?`)) return;

    await axios.post('/api/tasks/bulk', {
      task_ids: selectedIds,
      action,
      status_id: action === 'status' && bulkStatusId ? Number(bulkStatusId) : null,
      assignee_ids: action === 'assign' && bulkAssigneeId ? [Number(bulkAssigneeId)] : null,
    });
    setSelectedIds([]);
    setBulkStatusId('');
    setBulkAssigneeId('');
    onTasksBulkUpdated?.();
  };

  return (
    <div className="space-y-3">
      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
          <span className="font-semibold text-brand-700 dark:text-brand-300">
            {selectedIds.length} task{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatusId}
              onChange={(e) => setBulkStatusId(e.target.value)}
              className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Change status...</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {bulkStatusId && (
              <button
                type="button"
                onClick={() => runBulkAction('status')}
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600"
              >
                Apply
              </button>
            )}

            <select
              value={bulkAssigneeId}
              onChange={(e) => setBulkAssigneeId(e.target.value)}
              className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Assign to...</option>
              {workspaceMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            {bulkAssigneeId && (
              <button
                type="button"
                onClick={() => runBulkAction('assign')}
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600"
              >
                Assign
              </button>
            )}

            <button
              type="button"
              onClick={() => runBulkAction('delete')}
              className="inline-flex items-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600"
            >
              <IconTrash className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50/70 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:bg-gray-900/50 dark:text-gray-400">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={paginatedTasks.length > 0 && selectedIds.length === paginatedTasks.length}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 rounded border-gray-300 text-brand-500"
                />
              </th>
              <th className="px-4 py-3">Task Name</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Priority</th>
              <th className="px-3 py-3">Assignees</th>
              <th className="px-3 py-3">Due Date</th>
              <th className="px-3 py-3">Tags</th>
              <th className="px-3 py-3">Project</th>
              <th className="px-3 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {paginatedTasks.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-12 text-center text-sm text-gray-500 dark:text-gray-400">
                  No tasks match your filters.{' '}
                  {onOpenCreate && (
                    <button type="button" onClick={() => onOpenCreate()} className="font-medium text-brand-500 hover:underline">
                      Create a task
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              groupedTasks.map((group) => (
                <Fragment key={group.key}>
                  {group.label && (
                    <tr className="bg-gray-50/80 dark:bg-gray-800/40">
                      <td colSpan={9} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                        {group.label} ({group.items.length})
                      </td>
                    </tr>
                  )}
                  {group.items.map((task) => {
                    const isExpanded = expandedIds.includes(task.id);
                    const hasSubtasks = (task.subtasks?.length || 0) > 0;
                    const isOverdue = !task.completed_at && task.due_date && task.due_date < new Date().toISOString().slice(0, 10);

                    return (
                      <Fragment key={task.id}>
                        <tr className="transition hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(task.id)}
                              onChange={() => toggleSelect(task.id)}
                              className="h-4 w-4 rounded border-gray-300 text-brand-500"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {hasSubtasks ? (
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(task.id)}
                                  className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                                >
                                  {isExpanded ? <IconChevronDown className="h-4 w-4" /> : <IconChevronRight className="h-4 w-4" />}
                                </button>
                              ) : (
                                <span className="w-4" />
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectTask?.(task.id)}
                                className={`text-left font-medium hover:text-brand-500 ${
                                  task.completed_at ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </button>
                              {hasSubtasks && (
                                <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                                  {task.completed_subtasks_count}/{task.subtasks_count}
                                </span>
                              )}
                              {task.comments_count > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-xs text-gray-400">
                                  <IconMessage className="h-3.5 w-3.5" /> {task.comments_count}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={task.status_id || ''}
                              onChange={(e) => handleInlineStatus(task, e.target.value)}
                              className="rounded-full border-0 px-2.5 py-1 text-xs font-semibold text-white focus:outline-hidden"
                              style={{ backgroundColor: task.status?.color || '#64748b' }}
                            >
                              {statuses.map((s) => (
                                <option key={s.id} value={s.id} className="bg-white text-gray-900">
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={task.priority}
                              onChange={(e) => handleInlinePriority(task, e.target.value)}
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize focus:outline-hidden ${
                                PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.normal
                              }`}
                            >
                              <option value="urgent">Urgent</option>
                              <option value="high">High</option>
                              <option value="normal">Normal</option>
                              <option value="low">Low</option>
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex -space-x-1.5">
                              {(task.assignees || []).slice(0, 3).map((u) => (
                                <span
                                  key={u.id}
                                  title={u.name}
                                  className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-xs font-semibold text-white dark:border-gray-900"
                                >
                                  {u.name?.charAt(0).toUpperCase()}
                                </span>
                              ))}
                              {(task.assignees || []).length > 3 && (
                                <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-gray-200 text-xs font-semibold text-gray-700 dark:border-gray-900 dark:bg-gray-700 dark:text-gray-200">
                                  +{task.assignees.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className={`px-3 py-3 text-xs ${isOverdue ? 'font-semibold text-red-500' : 'text-gray-500 dark:text-gray-400'}`}>
                            {task.due_date || '—'}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap gap-1">
                              {(task.tags || []).map((tag) => (
                                <span
                                  key={tag.id}
                                  className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                                  style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                                >
                                  {tag.name}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs text-gray-600 dark:text-gray-400">
                            {task.project?.name || '—'}
                          </td>
                          <td className="px-3 py-3 text-xs text-gray-400">
                            {task.created_at ? task.created_at.slice(0, 10) : '—'}
                          </td>
                        </tr>

                        {isExpanded &&
                          (task.subtasks || []).map((sub) => (
                            <tr key={sub.id} className="bg-gray-50/40 dark:bg-white/[0.01]">
                              <td />
                              <td className="px-4 py-2 pl-12 text-xs text-gray-700 dark:text-gray-300">
                                <button type="button" onClick={() => onSelectTask?.(task.id)} className="hover:text-brand-500">
                                  ↳ {sub.title}
                                </button>
                              </td>
                              <td className="px-3 py-2 text-xs text-gray-500">{sub.status?.name}</td>
                              <td className="px-3 py-2 text-xs capitalize text-gray-500">{sub.priority}</td>
                              <td colSpan={5} />
                            </tr>
                          ))}
                      </Fragment>
                    );
                  })}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>
            Showing {(page - 1) * perPage + 1}–{Math.min(page * perPage, sortedTasks.length)} of {sortedTasks.length} tasks
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 disabled:opacity-40 dark:border-gray-700"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 disabled:opacity-40 dark:border-gray-700"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
