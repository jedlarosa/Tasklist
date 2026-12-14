import { useEffect, useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import TaskListView from '../../Components/Tasks/TaskListView';
import TaskKanbanView from '../../Components/Tasks/TaskKanbanView';
import TaskCreateModal from '../../Components/Tasks/TaskCreateModal';
import TaskDetailDrawer from '../../Components/Tasks/TaskDetailDrawer';
import { IconKanban, IconList, IconPlus } from '../../Components/Icons';

export default function Index({
  title = 'All Tasks',
  tasks: initialTasks = [],
  projects = [],
  workspaceMembers = [],
  tags = [],
  savedViews = [],
  initialView = 'list',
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

  const [search, setSearch] = useState('');
  const [filterProject, setFilterProject] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('');
  const [filterQuick, setFilterQuick] = useState('');
  const [groupBy, setGroupBy] = useState('none');
  const [sortBy, setSortBy] = useState('position');

  const todayStr = new Date().toISOString().slice(0, 10);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterProject && String(t.project_id) !== filterProject) return false;
      if (filterStatus && String(t.status_id) !== filterStatus) return false;
      if (filterPriority && t.priority !== filterPriority) return false;
      if (filterAssignee && !(t.assignees || []).some((a) => String(a.id) === filterAssignee)) return false;
      if (filterQuick === 'overdue' && (t.completed_at || !t.due_date || t.due_date >= todayStr)) return false;
      if (filterQuick === 'completed' && !t.completed_at) return false;
      if (filterQuick === 'unassigned' && (t.assignees || []).length > 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tasks, filterProject, filterStatus, filterPriority, filterAssignee, filterQuick, search, todayStr]);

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

  const saveCurrentView = async () => {
    const name = prompt('Saved view name:');
    if (!name?.trim()) return;
    await axios.post('/api/saved-views', {
      name: name.trim(),
      view_type: viewMode,
      filters: { project: filterProject, status: filterStatus, priority: filterPriority, assignee: filterAssignee, quick: filterQuick, search },
      sort: { sortBy },
      group_by: groupBy,
    });
    router.reload({ only: ['savedViews'] });
  };

  return (
    <AuthenticatedLayout>
      <Head title={title} />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {filteredTasks.length} task{filteredTasks.length === 1 ? '' : 's'} shown
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreateDefaultStatus(null);
              setCreateOpen(true);
            }}
            disabled={projects.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            <IconPlus className="h-4 w-4" /> Create Task
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'list' ? 'bg-white text-gray-900 shadow-xs dark:bg-gray-900 dark:text-white' : 'text-gray-500'
              }`}
            >
              <IconList className="h-4 w-4" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'kanban' ? 'bg-white text-gray-900 shadow-xs dark:bg-gray-900 dark:text-white' : 'text-gray-500'
              }`}
            >
              <IconKanban className="h-4 w-4" /> Kanban
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="h-9 w-40 rounded-lg border border-gray-200 bg-transparent px-3 text-xs dark:border-gray-700 dark:text-white"
            />
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
            <select
              value={filterQuick}
              onChange={(e) => setFilterQuick(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Quick Filter</option>
              <option value="overdue">Overdue</option>
              <option value="completed">Completed</option>
              <option value="unassigned">Unassigned</option>
            </select>
            {viewMode === 'list' && (
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option value="none">Group: None</option>
                <option value="status">Group: Status</option>
                <option value="priority">Group: Priority</option>
                <option value="project">Group: Project</option>
              </select>
            )}
            <button
              type="button"
              onClick={saveCurrentView}
              className="h-9 rounded-lg border border-gray-200 px-3 text-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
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
            onSelectTask={(id) => setSelectedTaskId(id)}
            onTaskUpdated={handleTaskUpdated}
            onTasksBulkUpdated={refreshFromServer}
            onOpenCreate={() => setCreateOpen(true)}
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
        defaultStatusId={createDefaultStatus}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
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
    </AuthenticatedLayout>
  );
}
