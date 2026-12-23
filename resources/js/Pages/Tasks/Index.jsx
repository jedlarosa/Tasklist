import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import Modal from '../../Components/UI/Modal';
import TaskListView from '../../Components/Tasks/TaskListView';
import TaskKanbanView from '../../Components/Tasks/TaskKanbanView';
import TaskCreateModal from '../../Components/Tasks/TaskCreateModal';
import TaskDetailDrawer from '../../Components/Tasks/TaskDetailDrawer';
import { IconCalendar, IconKanban, IconList, IconPlus } from '../../Components/Icons';

export default function Index({
  title = 'All Tasks',
  tasks: initialTasks = [],
  projects = [],
  workspaceMembers = [],
  tags = [],
  savedViews = [],
  initialView = 'list',
  initialSearch = '',
}) {
  const { auth, workspace } = usePage().props;
  const statuses = workspace?.current?.statuses || [];

  const [tasks, setTasks] = useState(initialTasks);
  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const [viewMode, setViewMode] = useState(initialView);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] = useState(null);

  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  useEffect(() => {
    setSearch(initialSearch || '');
    setDebouncedSearch(initialSearch || '');
  }, [initialSearch]);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(t);
  }, [search]);

  const [filterProject, setFilterProject] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [filterQuick, setFilterQuick] = useState('');
  const [groupBy, setGroupBy] = useState('status');
  const [sortBy, setSortBy] = useState('position');
  const [selectedSavedViewId, setSelectedSavedViewId] = useState('');
  const [saveViewModalOpen, setSaveViewModalOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState('');
  const [saveViewShared, setSaveViewShared] = useState(false);
  const [savingView, setSavingView] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterProject && String(t.project_id) !== filterProject) return false;
      if (filterStatus && String(t.status_id) !== filterStatus) return false;
      if (filterPriority && t.priority !== filterPriority) return false;
      if (filterAssignee && !(t.assignees || []).some((a) => String(a.id) === filterAssignee)) return false;
      if (filterTag && !(t.tags || []).some((tg) => String(tg.id) === filterTag)) return false;
      if (filterQuick === 'overdue' && (t.completed_at || !t.due_date || t.due_date >= todayStr)) return false;
      if (filterQuick === 'completed' && !t.completed_at) return false;
      if (filterQuick === 'unassigned' && (t.assignees || []).length > 0) return false;
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tasks, filterProject, filterStatus, filterPriority, filterAssignee, filterTag, filterQuick, debouncedSearch, todayStr]);

  const handleTaskUpdated = (updated) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
  };

  const handleTaskDeleted = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleTaskCreated = (newTask) => {
    setTasks((prev) => [...prev, newTask]);
  };

  const refreshFromServer = () => {
    router.reload({ only: ['tasks'], onSuccess: (page) => setTasks(page.props.tasks || []) });
  };

  const saveCurrentView = async (e) => {
    e.preventDefault();
    if (!saveViewName.trim()) return;
    setSavingView(true);
    try {
      await axios.post('/api/saved-views', {
        name: saveViewName.trim(),
        view_type: viewMode,
        filters: {
          project: filterProject,
          status: filterStatus,
          priority: filterPriority,
          assignee: filterAssignee,
          tag: filterTag,
          quick: filterQuick,
          search,
        },
        sort: { sortBy },
        group_by: groupBy,
        is_shared: saveViewShared,
      });
      setSaveViewName('');
      setSaveViewShared(false);
      setSaveViewModalOpen(false);
      router.reload({ only: ['savedViews'] });
    } finally {
      setSavingView(false);
    }
  };

  const deleteSavedView = async (id) => {
    if (!id || !confirm('Delete this saved view?')) return;
    await axios.delete(`/api/saved-views/${id}`);
    setSelectedSavedViewId('');
    router.reload({ only: ['savedViews'] });
  };

  const applySavedView = (view) => {
    if (view.view_type) setViewMode(view.view_type);
    const f = view.filters || {};
    setFilterProject(f.project || '');
    setFilterStatus(f.status || '');
    setFilterPriority(f.priority || '');
    setFilterAssignee(f.assignee || '');
    setFilterTag(f.tag || '');
    setFilterQuick(f.quick || '');
    setSearch(f.search || '');
    setGroupBy(view.group_by || 'status');
    setSortBy(view.sort?.sortBy || 'position');
  };

  const quickListId = useMemo(() => {
    if (filterProject) {
      return projects.find((p) => String(p.id) === filterProject)?.lists?.[0]?.id || null;
    }
    return projects[0]?.lists?.[0]?.id || null;
  }, [filterProject, projects]);

  return (
    <AuthenticatedLayout>
      <Head title={title} />
      <main className="mx-auto w-full max-w-screen-2xl space-y-4 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filteredTasks.length} task{filteredTasks.length === 1 ? '' : 's'} across {projects.length} project{projects.length === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreateDefaultStatus(null);
              setCreateOpen(true);
            }}
            disabled={projects.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3] disabled:opacity-50"
          >
            <IconPlus className="h-3.5 w-3.5" /> Create Task
          </button>
        </div>

        {/* ClickUp View Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <IconList className="h-3.5 w-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'kanban'
                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <IconKanban className="h-3.5 w-3.5" /> Board
            </button>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 dark:hover:bg-white/[0.04]"
            >
              <IconCalendar className="h-3.5 w-3.5" /> Calendar
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="h-8 w-40 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 text-xs focus:border-indigo-400 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-white/[0.03] dark:text-white"
            />
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Priority</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
            <select
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Assignee</option>
              {workspaceMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            {tags.length > 0 && (
              <select
                value={filterTag}
                onChange={(e) => setFilterTag(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Tag</option>
                {tags.map((tg) => (
                  <option key={tg.id} value={tg.id}>{tg.name}</option>
                ))}
              </select>
            )}
            <select
              value={filterQuick}
              onChange={(e) => setFilterQuick(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Quick Filter</option>
              <option value="overdue">Overdue</option>
              <option value="completed">Completed</option>
              <option value="unassigned">Unassigned</option>
            </select>
            {viewMode === 'list' && (
              <>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="status">Group: Status</option>
                  <option value="priority">Group: Priority</option>
                  <option value="project">Group: Project</option>
                  <option value="none">Group: None</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="position">Sort: Manual</option>
                  <option value="due_date">Sort: Due Date</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="created_at">Sort: Created</option>
                </select>
              </>
            )}

            {savedViews.length > 0 && (
              <div className="inline-flex items-center gap-1">
                <select
                  value={selectedSavedViewId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedSavedViewId(id);
                    const v = savedViews.find((sv) => String(sv.id) === id);
                    if (v) applySavedView(v);
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="">Saved Views...</option>
                  {savedViews.map((sv) => (
                    <option key={sv.id} value={sv.id}>{sv.name}</option>
                  ))}
                </select>
                {selectedSavedViewId && (
                  <button
                    type="button"
                    onClick={() => deleteSavedView(selectedSavedViewId)}
                    className="h-8 rounded-lg border border-rose-200 px-2 text-[11px] font-semibold text-rose-500 hover:bg-rose-50 dark:border-rose-500/30"
                    title="Delete selected saved view"
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setSaveViewModalOpen(true)}
              className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Save View
            </button>
          </div>
        </div>

        {viewMode === 'list' ? (
          <TaskListView
            tasks={filteredTasks}
            statuses={statuses}
            workspaceMembers={workspaceMembers}
            groupBy={groupBy}
            sortBy={sortBy}
            quickCreateListId={quickListId}
            onSelectTask={(id) => setSelectedTaskId(id)}
            onTaskUpdated={handleTaskUpdated}
            onTaskCreated={handleTaskCreated}
            onTasksBulkUpdated={refreshFromServer}
            onOpenCreate={(statusId) => {
              setCreateDefaultStatus(statusId || null);
              setCreateOpen(true);
            }}
          />
        ) : (
          <TaskKanbanView
            tasks={filteredTasks}
            statuses={statuses}
            onSelectTask={(id) => setSelectedTaskId(id)}
            onTasksChange={setTasks}
            onOpenCreate={(statusId) => {
              setCreateDefaultStatus(statusId);
              setCreateOpen(true);
            }}
          />
        )}
      </main>

      <TaskCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        defaultProjectId={filterProject ? Number(filterProject) : null}
        defaultStatusId={createDefaultStatus}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
        tags={tags}
        onCreated={handleTaskCreated}
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
        tags={tags}
        currentUser={auth?.user}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={handleTaskUpdated}
        onTaskCreated={handleTaskCreated}
        onTaskDeleted={handleTaskDeleted}
      />

      <Modal isOpen={saveViewModalOpen} onClose={() => setSaveViewModalOpen(false)} title="Save Current View">
        <form onSubmit={saveCurrentView} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">View Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={saveViewName}
              onChange={(e) => setSaveViewName(e.target.value)}
              placeholder="e.g. Overdue Urgent Tasks"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={saveViewShared}
              onChange={(e) => setSaveViewShared(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#5b4ee4]"
            />
            Share this view with workspace members
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveViewModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingView}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white"
            >
              {savingView ? 'Saving...' : 'Save View'}
            </button>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
