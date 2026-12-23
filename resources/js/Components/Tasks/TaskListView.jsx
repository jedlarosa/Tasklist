import { Fragment, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { AvatarGroup } from '../UI/Avatar';
import { PRIORITY_CONFIG } from '../UI/PriorityFlag';
import { formatHMS, formatShortDuration, useTimeTracker } from '../../lib/TimeTrackerContext';
import {
  IconCheckCircle,
  IconChevronDown,
  IconChevronRight,
  IconClock,
  IconFlag,
  IconMessage,
  IconPaperclip,
  IconPlus,
  IconTrash,
} from '../Icons';

export default function TaskListView({
  tasks = [],
  statuses = [],
  workspaceMembers = [],
  groupBy = 'status',
  sortBy = 'position',
  quickCreateListId = null,
  onSelectTask,
  onTaskUpdated,
  onTaskCreated,
  onTasksBulkUpdated,
  onOpenCreate,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [expandedSubtasks, setExpandedSubtasks] = useState([]);
  const [collapsedGroups, setCollapsedGroups] = useState([]);
  const [bulkStatusId, setBulkStatusId] = useState('');
  const [bulkAssigneeId, setBulkAssigneeId] = useState('');
  const [inlineGroupKey, setInlineGroupKey] = useState(null);
  const [inlineTitle, setInlineTitle] = useState('');
  const [inlineSubmitting, setInlineSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 40;
  const { activeTimer, elapsedSeconds, startTimer, stopTimer } = useTimeTracker();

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
    if (groupBy === 'none') {
      return [{ key: 'all', label: 'All Tasks', color: '#64748b', statusId: statuses[0]?.id || null, items: paginatedTasks }];
    }

    if (groupBy === 'status') {
      const groups = statuses.map((s) => ({
        key: `status-${s.id}`,
        label: s.name,
        color: s.color,
        statusId: s.id,
        items: paginatedTasks.filter((t) => Number(t.status_id) === Number(s.id)),
      }));
      const unassignedStatus = paginatedTasks.filter((t) => !statuses.some((s) => Number(s.id) === Number(t.status_id)));
      if (unassignedStatus.length > 0) {
        groups.push({ key: 'status-none', label: 'No Status', color: '#64748b', statusId: null, items: unassignedStatus });
      }
      return groups;
    }

    const map = new Map();
    for (const t of paginatedTasks) {
      let key = 'Other';
      let color = '#64748b';
      if (groupBy === 'priority') {
        key = (PRIORITY_CONFIG[t.priority]?.label || 'Normal').toUpperCase();
        color = t.priority === 'urgent' ? '#ef4444' : t.priority === 'high' ? '#f59e0b' : t.priority === 'normal' ? '#5b4ee4' : '#64748b';
      } else if (groupBy === 'project') {
        key = t.project?.name || 'No Project';
        color = t.project?.color || '#5b4ee4';
      }
      if (!map.has(key)) map.set(key, { key, label: key, color, statusId: null, items: [] });
      map.get(key).items.push(t);
    }
    return Array.from(map.values());
  }, [paginatedTasks, groupBy, statuses]);

  const toggleGroupCollapse = (key) => {
    setCollapsedGroups((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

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

  const toggleExpandSubtasks = (id) => {
    setExpandedSubtasks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleInlineStatus = async (task, statusId) => {
    const res = await axios.patch(`/api/tasks/${task.id}/status`, { status_id: Number(statusId) });
    onTaskUpdated?.(res.data.data);
  };

  const handleQuickComplete = async (task) => {
    const doneStatus = statuses.find((s) => s.is_completed);
    const todoStatus = statuses.find((s) => s.is_default) || statuses[0];
    const target = task.completed_at ? todoStatus : doneStatus;
    if (!target) return;
    await handleInlineStatus(task, target.id);
  };

  const handleInlinePriority = async (task, priority) => {
    const res = await axios.patch(`/api/tasks/${task.id}/priority`, { priority });
    onTaskUpdated?.(res.data.data);
  };

  const handleInlineDueDate = async (task, dueDate) => {
    const res = await axios.put(`/api/tasks/${task.id}`, { due_date: dueDate || null });
    onTaskUpdated?.(res.data.data);
  };

  const handleInlineCreate = async (e, group) => {
    e.preventDefault();
    if (!inlineTitle.trim() || !quickCreateListId) return;
    setInlineSubmitting(true);
    try {
      const res = await axios.post('/api/tasks', {
        task_list_id: Number(quickCreateListId),
        status_id: group.statusId || undefined,
        title: inlineTitle.trim(),
        priority: 'normal',
      });
      onTaskCreated?.(res.data.data);
      setInlineTitle('');
      setInlineGroupKey(null);
    } finally {
      setInlineSubmitting(false);
    }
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

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      {groupedTasks.map((group) => {
        const isCollapsed = collapsedGroups.includes(group.key);
        return (
          <div
            key={group.key}
            className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
          >
            {/* Group Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-3.5 py-2 dark:border-slate-800/80 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleGroupCollapse(group.key)}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10"
                >
                  {isCollapsed ? <IconChevronRight className="h-4 w-4" /> : <IconChevronDown className="h-4 w-4" />}
                </button>
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white shadow-2xs"
                  style={{ backgroundColor: group.color || '#64748b' }}
                >
                  {group.label}
                </span>
                <span className="text-xs font-semibold text-slate-400">{group.items.length}</span>
              </div>

              {(quickCreateListId || onOpenCreate) && (
                <button
                  type="button"
                  onClick={() => {
                    if (quickCreateListId) {
                      setInlineGroupKey(group.key);
                      setInlineTitle('');
                    } else {
                      onOpenCreate?.(group.statusId);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                >
                  <IconPlus className="h-3.5 w-3.5" /> Add Task
                </button>
              )}
            </div>

            {!isCollapsed && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800/80">
                      <th className="w-9 px-3 py-2">
                        <input
                          type="checkbox"
                          checked={paginatedTasks.length > 0 && selectedIds.length === paginatedTasks.length}
                          onChange={toggleSelectAll}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#5b4ee4]"
                        />
                      </th>
                      <th className="px-2 py-2">Name</th>
                      <th className="w-32 px-2 py-2">Assignee</th>
                      <th className="w-32 px-2 py-2">Due Date</th>
                      <th className="w-28 px-2 py-2">Priority</th>
                      <th className="w-36 px-2 py-2">Status</th>
                      <th className="w-36 px-2 py-2">Tags</th>
                      <th className="w-24 px-2 py-2">Created</th>
                      <th className="w-36 px-3 py-2">Project</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/80 dark:divide-slate-800/60">
                    {group.items.map((task) => {
                      const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
                      const isExpanded = expandedSubtasks.includes(task.id);
                      const isOverdue = !task.completed_at && task.due_date && task.due_date < todayStr;
                      const prioCfg = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.normal;

                      return (
                        <Fragment key={task.id}>
                          <tr className="group transition hover:bg-slate-50/90 dark:hover:bg-white/[0.02]">
                            <td className="px-3 py-2.5">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(task.id)}
                                onChange={() => toggleSelect(task.id)}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-[#5b4ee4]"
                              />
                            </td>

                            <td className="px-2 py-2.5">
                              <div className="flex items-center gap-2">
                                {subtasks.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpandSubtasks(task.id)}
                                    className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10"
                                  >
                                    {isExpanded ? <IconChevronDown className="h-3.5 w-3.5" /> : <IconChevronRight className="h-3.5 w-3.5" />}
                                  </button>
                                ) : (
                                  <span className="w-4" />
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleQuickComplete(task)}
                                  title={task.completed_at ? 'Reopen task' : 'Complete task'}
                                  className={`shrink-0 transition ${
                                    task.completed_at
                                      ? 'text-emerald-500'
                                      : 'text-slate-300 hover:text-emerald-500 dark:text-slate-600'
                                  }`}
                                >
                                  <IconCheckCircle className="h-4 w-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onSelectTask?.(task.id)}
                                  className={`truncate text-left text-[13px] font-medium transition hover:text-[#5b4ee4] dark:hover:text-indigo-400 ${
                                    task.completed_at ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {task.title}
                                </button>

                                {subtasks.length > 0 && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                    {task.completed_subtasks_count}/{task.subtasks_count}
                                  </span>
                                )}
                                {task.comments_count > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
                                    <IconMessage className="h-3 w-3" /> {task.comments_count}
                                  </span>
                                )}
                                {task.attachments_count > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
                                    <IconPaperclip className="h-3 w-3" /> {task.attachments_count}
                                  </span>
                                )}
                                {((task.tracked_seconds ?? 0) > 0 || activeTimer?.task_id === task.id) && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                      activeTimer?.task_id === task.id
                                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                    }`}
                                  >
                                    <IconClock className="h-2.5 w-2.5" />
                                    {activeTimer?.task_id === task.id
                                      ? formatHMS(elapsedSeconds)
                                      : formatShortDuration(task.tracked_seconds)}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    activeTimer?.task_id === task.id
                                      ? void stopTimer().then(() =>
                                          router.reload({ preserveScroll: true, preserveState: true })
                                        )
                                      : void startTimer(task.id)
                                  }
                                  title={activeTimer?.task_id === task.id ? 'Stop work timer' : 'Start work timer'}
                                  className={`opacity-0 transition group-hover:opacity-100 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    activeTimer?.task_id === task.id
                                      ? 'opacity-100 bg-rose-600 text-white'
                                      : 'bg-indigo-50 text-[#5b4ee4] hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300'
                                  }`}
                                >
                                  {activeTimer?.task_id === task.id ? 'Stop' : '▶ Time'}
                                </button>
                              </div>
                            </td>

                            <td className="px-2 py-2.5">
                              <button type="button" onClick={() => onSelectTask?.(task.id)} className="text-left">
                                <AvatarGroup users={task.assignees} max={3} size="xs" />
                              </button>
                            </td>

                            <td className="px-2 py-2.5">
                              <input
                                type="date"
                                value={task.due_date || ''}
                                onChange={(e) => handleInlineDueDate(task, e.target.value)}
                                className={`h-7 rounded-md border border-transparent bg-transparent px-1 text-xs hover:border-slate-200 focus:border-indigo-400 focus:outline-hidden dark:hover:border-slate-700 ${
                                  isOverdue ? 'font-semibold text-rose-500' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              />
                            </td>

                            <td className="px-2 py-2.5">
                              <div className="inline-flex items-center gap-1">
                                <IconFlag className={`h-3 w-3 ${prioCfg.color}`} />
                                <select
                                  value={task.priority}
                                  onChange={(e) => handleInlinePriority(task, e.target.value)}
                                  className="cursor-pointer bg-transparent text-xs font-medium capitalize text-slate-700 focus:outline-hidden dark:text-slate-200"
                                >
                                  <option value="urgent" className="bg-white text-slate-900">Urgent</option>
                                  <option value="high" className="bg-white text-slate-900">High</option>
                                  <option value="normal" className="bg-white text-slate-900">Normal</option>
                                  <option value="low" className="bg-white text-slate-900">Low</option>
                                </select>
                              </div>
                            </td>

                            <td className="px-2 py-2.5">
                              <select
                                value={task.status_id || ''}
                                onChange={(e) => handleInlineStatus(task, e.target.value)}
                                className="h-6 cursor-pointer rounded-md border-0 px-2 text-[11px] font-bold uppercase tracking-wide text-white focus:outline-hidden"
                                style={{ backgroundColor: task.status?.color || '#64748b' }}
                              >
                                {statuses.map((s) => (
                                  <option key={s.id} value={s.id} className="bg-white text-slate-900">
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="px-2 py-2.5">
                              <div className="flex flex-wrap gap-1">
                                {(Array.isArray(task.tags) ? task.tags : []).map((tag) => (
                                  <span
                                    key={tag.id}
                                    className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                    style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                                  >
                                    {tag.name}
                                  </span>
                                ))}
                              </div>
                            </td>

                            <td className="px-2 py-2.5 text-[11px] text-slate-400">
                              {task.created_at ? String(task.created_at).slice(0, 10) : '—'}
                            </td>

                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                {task.project && (
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: task.project.color || '#5b4ee4' }}
                                  />
                                )}
                                <span className="truncate">{task.project?.name || '—'}</span>
                              </span>
                            </td>
                          </tr>

                          {isExpanded &&
                            subtasks.map((sub) => (
                              <tr key={sub.id} className="bg-slate-50/50 dark:bg-white/[0.015]">
                                <td />
                                <td className="px-2 py-2 pl-12">
                                  <button
                                    type="button"
                                    onClick={() => onSelectTask?.(task.id)}
                                    className={`text-xs hover:text-[#5b4ee4] ${
                                      sub.completed_at ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    ↳ {sub.title}
                                  </button>
                                </td>
                                <td className="px-2 py-2">
                                  <AvatarGroup users={sub.assignees} max={2} size="xs" />
                                </td>
                                <td className="px-2 py-2 text-[11px] text-slate-400">{sub.due_date || '—'}</td>
                                <td className="px-2 py-2 text-[11px] capitalize text-slate-500">{sub.priority}</td>
                                <td className="px-2 py-2 text-[11px] text-slate-500">{sub.status?.name}</td>
                                <td colSpan={3} />
                              </tr>
                            ))}
                        </Fragment>
                      );
                    })}

                    {/* Inline Quick Add Row */}
                    {quickCreateListId && inlineGroupKey === group.key && (
                      <tr className="bg-indigo-50/40 dark:bg-indigo-500/5">
                        <td />
                        <td colSpan={8} className="px-2 py-2">
                          <form onSubmit={(e) => handleInlineCreate(e, group)} className="flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              value={inlineTitle}
                              onChange={(e) => setInlineTitle(e.target.value)}
                              placeholder="Type task name and press Enter..."
                              className="h-8 flex-1 rounded-lg border border-indigo-300 bg-white px-3 text-xs text-slate-800 focus:outline-hidden dark:border-indigo-500/40 dark:bg-[#0d111d] dark:text-white"
                            />
                            <button
                              type="submit"
                              disabled={inlineSubmitting}
                              className="h-8 rounded-lg bg-[#5b4ee4] px-3 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setInlineGroupKey(null)}
                              className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-500 dark:border-slate-700"
                            >
                              Cancel
                            </button>
                          </form>
                        </td>
                      </tr>
                    )}

                    {group.items.length === 0 && inlineGroupKey !== group.key && (
                      <tr>
                        <td colSpan={9} className="px-6 py-4 text-center text-xs text-slate-400">
                          No tasks in {group.label}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {(page - 1) * perPage + 1}–{Math.min(page * perPage, sortedTasks.length)} of {sortedTasks.length} tasks
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Floating ClickUp-style Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 z-99999 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border border-slate-700 bg-[#0f172a] px-4 py-2.5 text-xs text-white shadow-2xl">
          <span className="font-bold text-indigo-300">
            {selectedIds.length} task{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div className="h-4 w-px bg-slate-700" />
          <div className="flex items-center gap-1.5">
            <select
              value={bulkStatusId}
              onChange={(e) => setBulkStatusId(e.target.value)}
              className="h-7 rounded-lg border border-slate-700 bg-slate-800 px-2 text-xs text-white"
            >
              <option value="">Set status...</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {bulkStatusId && (
              <button
                type="button"
                onClick={() => runBulkAction('status')}
                className="h-7 rounded-lg bg-[#5b4ee4] px-2.5 font-semibold hover:bg-[#4c3fd3]"
              >
                Apply
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={bulkAssigneeId}
              onChange={(e) => setBulkAssigneeId(e.target.value)}
              className="h-7 rounded-lg border border-slate-700 bg-slate-800 px-2 text-xs text-white"
            >
              <option value="">Assign to...</option>
              {workspaceMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            {bulkAssigneeId && (
              <button
                type="button"
                onClick={() => runBulkAction('assign')}
                className="h-7 rounded-lg bg-[#5b4ee4] px-2.5 font-semibold hover:bg-[#4c3fd3]"
              >
                Assign
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => runBulkAction('delete')}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-rose-600 px-2.5 font-semibold hover:bg-rose-700"
          >
            <IconTrash className="h-3.5 w-3.5" /> Delete
          </button>

          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-slate-400 hover:text-white"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
