import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import TaskListView from '../../Components/Tasks/TaskListView';
import TaskKanbanView from '../../Components/Tasks/TaskKanbanView';
import TaskCreateModal from '../../Components/Tasks/TaskCreateModal';
import TaskDetailDrawer from '../../Components/Tasks/TaskDetailDrawer';
import { IconKanban, IconList, IconPlus, IconSettings, IconUsers } from '../../Components/Icons';

export default function Show({
  project,
  tasks: initialTasks = [],
  workspaceMembers = [],
  tags = [],
  savedViews = [],
  activeListId = null,
  initialView = 'list',
  projectPermissions = {},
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
  const [listModalOpen, setListModalOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('');
  const [filterList, setFilterList] = useState(activeListId ? String(activeListId) : '');
  const [groupBy, setGroupBy] = useState('none');
  const [sortBy, setSortBy] = useState('position');

  const listForm = useForm({ name: '', description: '' });
  const memberForm = useForm({ user_id: '', role: 'member' });
  const projectForm = useForm({
    name: project.name || '',
    description: project.description || '',
    color: project.color || '#465fff',
    status: project.status || 'active',
    is_archived: Boolean(project.is_archived),
  });

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterList && String(t.task_list_id) !== filterList) return false;
      if (filterStatus && String(t.status_id) !== filterStatus) return false;
      if (filterPriority && t.priority !== filterPriority) return false;
      if (filterAssignee && !(t.assignees || []).some((a) => String(a.id) === filterAssignee)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tasks, filterList, filterStatus, filterPriority, filterAssignee, search]);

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
      project_id: project.id,
      view_type: viewMode,
      filters: { status: filterStatus, priority: filterPriority, assignee: filterAssignee, list: filterList, search },
      sort: { sortBy },
      group_by: groupBy,
    });
    router.reload({ only: ['savedViews'] });
  };

  const applySavedView = (view) => {
    if (view.view_type) setViewMode(view.view_type);
    const f = view.filters || {};
    setFilterStatus(f.status || '');
    setFilterPriority(f.priority || '');
    setFilterAssignee(f.assignee || '');
    setFilterList(f.list || '');
    setSearch(f.search || '');
    setGroupBy(view.group_by || 'none');
    setSortBy(view.sort?.sortBy || 'position');
  };

  return (
    <AuthenticatedLayout>
      <Head title={project.name} />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        {/* Project Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl font-bold text-white"
              style={{ backgroundColor: project.color || '#465fff' }}
            >
              {project.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Link href="/projects" className="hover:underline">Projects</Link>
                <span>/</span>
                <span>{project.name}</span>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">{project.name}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {projectPermissions.can_edit_project && (
              <button
                type="button"
                onClick={() => setEditProjectOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <IconSettings className="h-4 w-4" /> Project Settings
              </button>
            )}
            {projectPermissions.can_manage_members && (
              <button
                type="button"
                onClick={() => setMembersModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <IconUsers className="h-4 w-4" /> Members ({project.members?.length || 0})
              </button>
            )}
            {projectPermissions.can_create_lists && (
              <button
                type="button"
                onClick={() => setListModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <IconPlus className="h-3.5 w-3.5" /> New List
              </button>
            )}
            {projectPermissions.can_create_tasks && (
              <button
                type="button"
                onClick={() => {
                  setCreateDefaultStatus(null);
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-600"
              >
                <IconPlus className="h-4 w-4" /> New Task
              </button>
            )}
          </div>
        </div>

        {/* Independent Project Lists Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterList('')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              !filterList
                ? 'bg-brand-500 text-white'
                : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300'
            }`}
          >
            All Lists ({tasks.length})
          </button>
          {(project.lists || []).map((list) => (
            <button
              key={list.id}
              type="button"
              onClick={() => setFilterList(String(list.id))}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filterList === String(list.id)
                  ? 'bg-brand-500 text-white'
                  : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300'
              }`}
            >
              {list.name} ({list.tasks_count})
            </button>
          ))}
        </div>

        {/* Toolbar: View Switcher + Search + Filters + Saved Views */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'list' ? 'bg-white text-gray-900 shadow-xs dark:bg-gray-900 dark:text-white' : 'text-gray-500'
              }`}
            >
              <IconList className="h-4 w-4" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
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
              placeholder="Filter tasks..."
              className="h-9 w-44 rounded-lg border border-gray-200 bg-transparent px-3 text-xs dark:border-gray-700 dark:text-white"
            />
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
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">All Assignees</option>
              {workspaceMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>

            {viewMode === 'list' && (
              <>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="none">Group: None</option>
                  <option value="status">Group: Status</option>
                  <option value="priority">Group: Priority</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="position">Sort: Manual</option>
                  <option value="due_date">Sort: Due Date</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="created_at">Sort: Created</option>
                </select>
              </>
            )}

            {savedViews.length > 0 && (
              <select
                onChange={(e) => {
                  const v = savedViews.find((sv) => String(sv.id) === e.target.value);
                  if (v) applySavedView(v);
                }}
                defaultValue=""
                className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option value="">Saved Views...</option>
                {savedViews.map((sv) => (
                  <option key={sv.id} value={sv.id}>{sv.name}</option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={saveCurrentView}
              className="h-9 rounded-lg border border-gray-200 px-3 text-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Save View
            </button>
          </div>
        </div>

        {/* Main Content: List View or Kanban View */}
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
            onOpenCreate={projectPermissions.can_create_tasks ? () => setCreateOpen(true) : null}
          />
        ) : (
          <TaskKanbanView
            tasks={filteredTasks}
            statuses={statuses}
            onSelectTask={(id) => setSelectedTaskId(id)}
            onTasksChange={setTasks}
            onOpenCreate={
              projectPermissions.can_create_tasks
                ? (statusId) => {
                    setCreateDefaultStatus(statusId);
                    setCreateOpen(true);
                  }
                : null
            }
          />
        )}
      </main>

      <TaskCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={[project]}
        defaultProjectId={project.id}
        defaultListId={filterList ? Number(filterList) : project.lists?.[0]?.id}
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

      {/* Project Settings Modal */}
      {editProjectOpen && (
        <div className="fixed inset-0 z-999999 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-[#111827]">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Project Settings</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                projectForm.put(`/projects/${project.id}`, { onSuccess: () => setEditProjectOpen(false) });
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Name</label>
                <input
                  type="text"
                  required
                  value={projectForm.data.name}
                  onChange={(e) => projectForm.setData('name', e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Status</label>
                <select
                  value={projectForm.data.status}
                  onChange={(e) => projectForm.setData('status', e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => router.post(`/projects/${project.id}/template`, { name: `${project.name} Template` })}
                  className="text-xs font-medium text-brand-500 hover:underline"
                >
                  Save as Template
                </button>
                {projectPermissions.can_delete_project && (
                  <button
                    type="button"
                    onClick={() => confirm('Delete this project?') && router.delete(`/projects/${project.id}`)}
                    className="text-xs font-medium text-red-500 hover:underline"
                  >
                    Delete Project
                  </button>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditProjectOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-700 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New List Modal */}
      {listModalOpen && (
        <div className="fixed inset-0 z-999999 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Create List</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                listForm.post(`/projects/${project.id}/lists`, {
                  onSuccess: () => {
                    listForm.reset();
                    setListModalOpen(false);
                  },
                });
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">List Name *</label>
                <input
                  type="text"
                  required
                  value={listForm.data.name}
                  onChange={(e) => listForm.setData('name', e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setListModalOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-700 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
                  Create List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project Members Modal */}
      {membersModalOpen && (
        <div className="fixed inset-0 z-999999 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Project Members & Access</h3>
            <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
              {(project.members || []).map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-gray-800">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium capitalize dark:bg-gray-800 dark:text-gray-300">
                      {m.role}
                    </span>
                    {m.id !== project.owner_id && (
                      <button
                        type="button"
                        onClick={() => router.delete(`/projects/${project.id}/members/${m.id}`)}
                        className="text-xs text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                memberForm.post(`/projects/${project.id}/members`, { onSuccess: () => memberForm.reset() });
              }}
              className="mt-4 flex gap-2 border-t border-gray-200 pt-4 dark:border-gray-800"
            >
              <select
                required
                value={memberForm.data.user_id}
                onChange={(e) => memberForm.setData('user_id', e.target.value)}
                className="h-9 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option value="">Select workspace member...</option>
                {workspaceMembers.map((wm) => (
                  <option key={wm.id} value={wm.id}>{wm.name}</option>
                ))}
              </select>
              <select
                value={memberForm.data.role}
                onChange={(e) => memberForm.setData('role', e.target.value)}
                className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>
              <button type="submit" className="rounded-lg bg-brand-500 px-3 text-xs font-medium text-white">
                Add
              </button>
            </form>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setMembersModalOpen(false)}
                className="rounded-lg border border-gray-300 px-4 py-1.5 text-sm dark:border-gray-700 dark:text-gray-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthenticatedLayout>
  );
}
