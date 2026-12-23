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
  const [manageListsOpen, setManageListsOpen] = useState(false);
  const [editingListId, setEditingListId] = useState(null);
  const [editingListName, setEditingListName] = useState('');
  const [editingListDescription, setEditingListDescription] = useState('');
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [overrideMember, setOverrideMember] = useState(null);
  const [overrideAllow, setOverrideAllow] = useState([]);
  const [overrideDeny, setOverrideDeny] = useState([]);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [saveViewModalOpen, setSaveViewModalOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState('');
  const [saveViewShared, setSaveViewShared] = useState(false);
  const [selectedSavedViewId, setSelectedSavedViewId] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(t);
  }, [search]);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('');
  const [filterTag, setFilterTag] = useState('');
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
      if (filterTag && !(t.tags || []).some((tg) => String(tg.id) === filterTag)) return false;
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tasks, filterList, filterStatus, filterPriority, filterAssignee, filterTag, debouncedSearch]);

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
    await axios.post('/api/saved-views', {
      name: saveViewName.trim(),
      project_id: project.id,
      view_type: viewMode,
      filters: { status: filterStatus, priority: filterPriority, assignee: filterAssignee, tag: filterTag, list: filterList, search },
      sort: { sortBy },
      group_by: groupBy,
      is_shared: saveViewShared,
    });
    setSaveViewName('');
    setSaveViewShared(false);
    setSaveViewModalOpen(false);
    router.reload({ only: ['savedViews'] });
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
    setFilterStatus(f.status || '');
    setFilterPriority(f.priority || '');
    setFilterAssignee(f.assignee || '');
    setFilterTag(f.tag || '');
    setFilterList(f.list || '');
    setSearch(f.search || '');
    setGroupBy(view.group_by || 'status');
    setSortBy(view.sort?.sortBy || 'position');
  };

  const OVERRIDE_PERMS = [
    'create_lists',
    'edit_lists',
    'create_tasks',
    'edit_tasks',
    'delete_tasks',
    'assign_tasks',
    'change_task_status',
    'manage_task_comments',
    'manage_task_attachments',
  ];

  const moveListOrder = (idx, dir) => {
    const lists = [...(project.lists || [])];
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= lists.length) return;
    [lists[idx], lists[targetIdx]] = [lists[targetIdx], lists[idx]];
    router.post(`/projects/${project.id}/lists/reorder`, {
      list_ids: lists.map((l) => l.id),
    });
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
              {(projectPermissions.can_edit_lists || projectPermissions.can_delete_lists) && (
                <button
                  type="button"
                  onClick={() => setManageListsOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                >
                  Manage Lists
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
        onClose={() => {
          setMembersModalOpen(false);
          setOverrideMember(null);
        }}
        title="Project Members & Access"
        subtitle="Manage per-project roles and custom permission overrides."
      >
        <div className="max-h-56 space-y-2 overflow-y-auto">
          {(project.members || []).map((m) => (
            <div key={m.id} className="space-y-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{m.name}</p>
                  <p className="text-[11px] text-slate-400">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {m.id === project.owner_id ? (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize dark:bg-slate-800 dark:text-slate-300">
                      {m.role} (Owner)
                    </span>
                  ) : (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) =>
                          router.post(`/projects/${project.id}/members`, {
                            user_id: m.id,
                            role: e.target.value,
                            permission_overrides: m.permission_overrides || null,
                          })
                        }
                        className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="member">Member</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (overrideMember?.id === m.id) {
                            setOverrideMember(null);
                          } else {
                            setOverrideMember(m);
                            setOverrideAllow(m.permission_overrides?.allow || []);
                            setOverrideDeny(m.permission_overrides?.deny || []);
                          }
                        }}
                        className="text-[11px] font-semibold text-[#5b4ee4] hover:underline"
                      >
                        Overrides
                      </button>
                      <button
                        type="button"
                        onClick={() => router.delete(`/projects/${project.id}/members/${m.id}`)}
                        className="text-[11px] font-semibold text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </div>

              {overrideMember?.id === m.id && (
                <div className="space-y-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Individual Overrides (Allow / Deny)
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {OVERRIDE_PERMS.map((perm) => {
                      const state = overrideAllow.includes(perm)
                        ? 'allow'
                        : overrideDeny.includes(perm)
                          ? 'deny'
                          : 'inherit';
                      return (
                        <div key={perm} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1 dark:bg-white/[0.03]">
                          <span className="truncate text-[11px]">{perm}</span>
                          <select
                            value={state}
                            onChange={(e) => {
                              const next = e.target.value;
                              setOverrideAllow((prev) => next === 'allow' ? [...new Set([...prev, perm])] : prev.filter((x) => x !== perm));
                              setOverrideDeny((prev) => next === 'deny' ? [...new Set([...prev, perm])] : prev.filter((x) => x !== perm));
                            }}
                            className="h-6 rounded border border-slate-200 bg-white px-1 text-[10px] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            <option value="inherit">Role Default</option>
                            <option value="allow">Force Allow</option>
                            <option value="deny">Force Deny</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setOverrideMember(null)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] dark:border-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        router.post(`/projects/${project.id}/members`, {
                          user_id: m.id,
                          role: m.role,
                          permission_overrides: { allow: overrideAllow, deny: overrideDeny },
                        });
                        setOverrideMember(null);
                      }}
                      className="rounded-lg bg-[#5b4ee4] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Save Overrides
                    </button>
                  </div>
                </div>
              )}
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
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => router.post(`/projects/${project.id}/template`, { name: `${project.name} Template` })}
                className="text-xs font-semibold text-[#5b4ee4] hover:underline"
              >
                Save as Template
              </button>
              <button
                type="button"
                onClick={() => router.post(`/projects/${project.id}/duplicate`)}
                className="text-xs font-semibold text-slate-700 hover:underline dark:text-slate-300"
              >
                Duplicate Project
              </button>
            </div>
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

      {/* Manage Lists Modal */}
      <Modal
        isOpen={manageListsOpen}
        onClose={() => {
          setManageListsOpen(false);
          setEditingListId(null);
        }}
        title="Manage Project Lists"
        subtitle="Rename, reorder, archive, or delete lists in this project."
      >
        <div className="space-y-2.5">
          {(project.lists || []).map((list, idx) => (
            <div key={list.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
              {editingListId === list.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    router.put(
                      `/lists/${list.id}`,
                      { name: editingListName, description: editingListDescription },
                      { onSuccess: () => setEditingListId(null) }
                    );
                  }}
                  className="space-y-2"
                >
                  <input
                    type="text"
                    required
                    value={editingListName}
                    onChange={(e) => setEditingListName(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700 dark:text-white"
                  />
                  <input
                    type="text"
                    value={editingListDescription}
                    onChange={(e) => setEditingListDescription(e.target.value)}
                    placeholder="Optional description..."
                    className="h-8 w-full rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700 dark:text-white"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingListId(null)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 dark:border-slate-700"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="rounded-lg bg-[#5b4ee4] px-3 py-1 font-semibold text-white">
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{list.name}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {list.tasks_count ?? 0} tasks{list.description ? ` • ${list.description}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {projectPermissions.can_edit_lists && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveListOrder(idx, -1)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 disabled:opacity-30 dark:border-slate-700"
                          title="Move up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === (project.lists || []).length - 1}
                          onClick={() => moveListOrder(idx, 1)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 disabled:opacity-30 dark:border-slate-700"
                          title="Move down"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingListId(list.id);
                            setEditingListName(list.name);
                            setEditingListDescription(list.description || '');
                          }}
                          className="font-semibold text-[#5b4ee4] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            router.put(`/lists/${list.id}`, { name: list.name, is_archived: true })
                          }
                          className="text-slate-500 hover:underline"
                        >
                          Archive
                        </button>
                      </>
                    )}
                    {projectPermissions.can_delete_lists && (
                      <button
                        type="button"
                        onClick={() =>
                          confirm(`Delete list "${list.name}" and its tasks?`) &&
                          router.delete(`/lists/${list.id}`)
                        }
                        className="font-semibold text-rose-500 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Modal>

      {/* Save View Modal */}
      <Modal isOpen={saveViewModalOpen} onClose={() => setSaveViewModalOpen(false)} title="Save Project View">
        <form onSubmit={saveCurrentView} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">View Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={saveViewName}
              onChange={(e) => setSaveViewName(e.target.value)}
              placeholder="e.g. Sprint Bug Triage"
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
            Share this view with project teammates
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveViewModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white">
              Save View
            </button>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
