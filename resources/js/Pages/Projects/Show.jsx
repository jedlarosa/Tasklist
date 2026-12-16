import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import Modal from '../../Components/UI/Modal';
import { AvatarGroup } from '../../Components/UI/Avatar';
import TaskListView from '../../Components/Tasks/TaskListView';
import TaskKanbanView from '../../Components/Tasks/TaskKanbanView';
import TaskCreateModal from '../../Components/Tasks/TaskCreateModal';
import TaskDetailDrawer from '../../Components/Tasks/TaskDetailDrawer';
import { IconCalendar, IconKanban, IconList, IconPlus, IconSettings, IconUsers } from '../../Components/Icons';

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
  const [groupBy, setGroupBy] = useState('status');
  const [sortBy, setSortBy] = useState('position');

  useEffect(() => {
    setFilterList(activeListId ? String(activeListId) : '');
  }, [activeListId]);

  const listForm = useForm({ name: '', description: '' });
  const memberForm = useForm({ user_id: '', role: 'member' });
  const projectForm = useForm({
    name: project.name || '',
    description: project.description || '',
    color: project.color || '#5b4ee4',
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
    setGroupBy(view.group_by || 'status');
    setSortBy(view.sort?.sortBy || 'position');
  };

  const defaultQuickListId = filterList ? Number(filterList) : project.lists?.[0]?.id || null;

  return (
    <AuthenticatedLayout>
      <Head title={project.name} />
      <main className="mx-auto w-full max-w-screen-2xl space-y-4 p-4 md:p-6">
        <FlashMessage />

        {/* ClickUp Project Header */}
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-black text-white shadow-xs"
                style={{ backgroundColor: project.color || '#5b4ee4' }}
              >
                {project.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <Link href="/projects" className="hover:text-slate-700 dark:hover:text-slate-200">Projects</Link>
                  <span>/</span>
                  <span className="text-slate-600 dark:text-slate-300">{project.name}</span>
                  <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {project.progress}% complete
                  </span>
                </div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">{project.name}</h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-1 hidden sm:block">
                <AvatarGroup users={project.members} max={4} size="xs" />
              </div>
              {projectPermissions.can_manage_members && (
                <button
                  type="button"
                  onClick={() => setMembersModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                >
                  <IconUsers className="h-3.5 w-3.5" /> Share ({project.members?.length || 0})
                </button>
              )}
              {projectPermissions.can_edit_project && (
                <button
                  type="button"
                  onClick={() => setEditProjectOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                >
                  <IconSettings className="h-3.5 w-3.5" /> Settings
                </button>
              )}
              {projectPermissions.can_create_lists && (
                <button
                  type="button"
                  onClick={() => setListModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                >
                  <IconPlus className="h-3.5 w-3.5" /> List
                </button>
              )}
              {projectPermissions.can_create_tasks && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateDefaultStatus(null);
                    setCreateOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3]"
                >
                  <IconPlus className="h-3.5 w-3.5" /> Task
                </button>
              )}
            </div>
          </div>

          {/* ClickUp Lists Bar */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setFilterList('')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                !filterList
                  ? 'bg-[#5b4ee4] text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]'
              }`}
            >
              Everything ({tasks.length})
            </button>
            {(project.lists || []).map((list) => (
              <button
                key={list.id}
                type="button"
                onClick={() => setFilterList(String(list.id))}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  filterList === String(list.id)
                    ? 'bg-[#5b4ee4] text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]'
                }`}
              >
                {list.name} <span className="ml-1 opacity-70">{list.tasks_count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ClickUp View Switcher & Filter Toolbar */}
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
              placeholder="Search in project..."
              className="h-8 w-40 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 text-xs focus:border-indigo-400 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-white/[0.03] dark:text-white"
            />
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

            {viewMode === 'list' && (
              <>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="status">Group: Status</option>
                  <option value="priority">Group: Priority</option>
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
              <select
                onChange={(e) => {
                  const v = savedViews.find((sv) => String(sv.id) === e.target.value);
                  if (v) applySavedView(v);
                }}
                defaultValue=""
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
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
              className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Save View
            </button>
          </div>
        </div>

        {/* Main Content: List or Kanban Board */}
        {viewMode === 'list' ? (
          <TaskListView
            tasks={filteredTasks}
            statuses={statuses}
            workspaceMembers={workspaceMembers}
            groupBy={groupBy}
            sortBy={sortBy}
            quickCreateListId={projectPermissions.can_create_tasks ? defaultQuickListId : null}
            onSelectTask={(id) => setSelectedTaskId(id)}
            onTaskUpdated={handleTaskUpdated}
            onTaskCreated={handleTaskCreated}
            onTasksBulkUpdated={refreshFromServer}
            onOpenCreate={
              projectPermissions.can_create_tasks
                ? (statusId) => {
                    setCreateDefaultStatus(statusId || null);
                    setCreateOpen(true);
                  }
                : null
            }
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
        defaultListId={defaultQuickListId}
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

      {/* New List Modal */}
      <Modal isOpen={listModalOpen} onClose={() => setListModalOpen(false)} title="Create List">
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
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">List Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={listForm.data.name}
              onChange={(e) => listForm.setData('name', e.target.value)}
              placeholder="e.g. Sprint 2, Bug Triage"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setListModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white">
              Create List
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Members Modal */}
      <Modal
        isOpen={membersModalOpen}
        onClose={() => setMembersModalOpen(false)}
        title="Project Members & Access"
        subtitle="Manage per-project roles for workspace members."
      >
        <div className="max-h-56 space-y-2 overflow-y-auto">
          {(project.members || []).map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{m.name}</p>
                <p className="text-[11px] text-slate-400">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize dark:bg-slate-800 dark:text-slate-300">
                  {m.role}
                </span>
                {m.id !== project.owner_id && (
                  <button
                    type="button"
                    onClick={() => router.delete(`/projects/${project.id}/members/${m.id}`)}
                    className="text-[11px] font-semibold text-rose-500 hover:underline"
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
          className="mt-4 flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <select
            required
            value={memberForm.data.user_id}
            onChange={(e) => memberForm.setData('user_id', e.target.value)}
            className="h-9 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="">Select workspace member...</option>
            {workspaceMembers.map((wm) => (
              <option key={wm.id} value={wm.id}>{wm.name}</option>
            ))}
          </select>
          <select
            value={memberForm.data.role}
            onChange={(e) => memberForm.setData('role', e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="member">Member</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" className="rounded-xl bg-[#5b4ee4] px-3 text-xs font-semibold text-white">
            Add
          </button>
        </form>
      </Modal>

      {/* Project Settings Modal */}
      <Modal isOpen={editProjectOpen} onClose={() => setEditProjectOpen(false)} title="Project Settings">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            projectForm.put(`/projects/${project.id}`, { onSuccess: () => setEditProjectOpen(false) });
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Name</label>
            <input
              type="text"
              required
              value={projectForm.data.name}
              onChange={(e) => projectForm.setData('name', e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Status</label>
            <select
              value={projectForm.data.status}
              onChange={(e) => projectForm.setData('status', e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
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
              className="text-xs font-semibold text-[#5b4ee4] hover:underline"
            >
              Save as Template
            </button>
            {projectPermissions.can_delete_project && (
              <button
                type="button"
                onClick={() => confirm('Delete this project?') && router.delete(`/projects/${project.id}`)}
                className="text-xs font-semibold text-rose-500 hover:underline"
              >
                Delete Project
              </button>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditProjectOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white">
              Save
            </button>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
