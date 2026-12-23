import { useEffect, useRef, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import useClickOutside from '../lib/useClickOutside';
import Modal from './UI/Modal';
import {
  IconCalendar,
  IconCheckSquare,
  IconChevronDown,
  IconChevronRight,
  IconFolder,
  IconGrid,
  IconInbox,
  IconKey,
  IconLayers,
  IconList,
  IconPlus,
  IconSettings,
  IconUsers,
} from './Icons';

const WS_STATUS_DOT = {
  active: 'bg-emerald-500',
  on_hold: 'bg-amber-500',
  archived: 'bg-slate-400',
};

const WS_STATUS_LABEL = {
  active: 'Active',
  on_hold: 'On Hold',
  archived: 'Archived',
};

const coreNav = [
  { key: 'dashboard', label: 'Home', href: '/dashboard', icon: IconGrid },
  { key: 'my-tasks', label: 'My Tasks', href: '/my-tasks', icon: IconCheckSquare },
  { key: 'inbox', label: 'Inbox', href: '/inbox', icon: IconInbox, badgeKey: 'unread_count' },
  { key: 'tasks', label: 'All Tasks', href: '/tasks', icon: IconList },
  { key: 'calendar', label: 'Calendar', href: '/calendar', icon: IconCalendar },
];

export default function Sidebar({ sidebarToggle, onCloseMobile }) {
  const { url, props } = usePage();
  const currentPath = url.split('?')[0];
  const queryParams = new URLSearchParams(url.split('?')[1] || '');
  const activeListQuery = queryParams.get('list_id');

  const workspace = props.workspace;
  const currentWorkspace = workspace?.current;
  const workspaces = workspace?.list || [];
  const permissions = workspace?.permissions || [];
  const canViewCredentials = Boolean(currentWorkspace && permissions.includes('view_workspace_credentials'));
  const canViewReports = Boolean(currentWorkspace && permissions.includes('view_reports'));
  const isPlatformAdmin = Boolean(props.auth?.user?.is_admin);
  const unreadCount = props.notifications?.unread_count || 0;
  const sidebarProjects = props.sidebar?.projects || [];

  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [createProjOpen, setCreateProjOpen] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState(() => {
    const match = currentPath.match(/^\/projects\/(\d+)/);
    return match ? [Number(match[1])] : sidebarProjects.slice(0, 2).map((p) => p.id);
  });

  const wsRef = useRef(null);
  useClickOutside(wsRef, () => setWsDropdownOpen(false), wsDropdownOpen);

  useEffect(() => {
    const match = currentPath.match(/^\/projects\/(\d+)/);
    if (match) {
      const pid = Number(match[1]);
      setExpandedProjects((prev) => (prev.includes(pid) ? prev : [...prev, pid]));
    }
  }, [currentPath]);

  const wsForm = useForm({ name: '', description: '', status: 'active' });
  const projForm = useForm({ name: '', color: '#7b68ee', description: '' });

  const isActive = (href) => currentPath === href || currentPath.startsWith(`${href}/`);

  const toggleProjectExpand = (projectId) => {
    setExpandedProjects((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId]
    );
  };

  const handleSwitchWorkspace = (workspaceId) => {
    setWsDropdownOpen(false);
    router.post(`/workspaces/${workspaceId}/switch`);
  };

  const handleCreateWorkspace = (e) => {
    e.preventDefault();
    wsForm.post('/workspaces', {
      onSuccess: () => {
        wsForm.reset();
        setCreateWsOpen(false);
      },
    });
  };

  const handleCreateProject = (e) => {
    e.preventDefault();
    projForm.post('/projects', {
      onSuccess: () => {
        projForm.reset();
        setCreateProjOpen(false);
      },
    });
  };

  return (
    <>
      <aside
        className={`sidebar fixed left-0 top-0 z-9999 flex h-screen w-[264px] shrink-0 flex-col justify-between overflow-y-hidden border-r border-slate-200/90 bg-white dark:border-slate-800/80 dark:bg-[#0d111d] lg:static lg:translate-x-0 ${
          sidebarToggle ? 'translate-x-0 lg:w-[76px]' : '-translate-x-full'
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {/* WORKSPACE SWITCHER HEADER */}
          <div className="border-b border-slate-100 px-3 py-3 dark:border-slate-800/80">
            {sidebarToggle ? (
              <Link
                href="/dashboard"
                className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] via-[#5b4ee4] to-[#0ea5e9] text-xs font-black text-white shadow-sm"
                title={currentWorkspace?.name || 'CyberWrath'}
              >
                {(currentWorkspace?.name || 'CW').slice(0, 2).toUpperCase()}
              </Link>
            ) : (
              <div ref={wsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setWsDropdownOpen((v) => !v)}
                  className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left transition hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7b68ee] via-[#5b4ee4] to-[#0ea5e9] text-xs font-black text-white shadow-xs">
                      {(currentWorkspace?.name || 'CW').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">
                        {currentWorkspace?.name || 'CyberWrath'}
                      </p>
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span
                          className={`inline-block h-1.5 w-1.5 rounded-full ${
                            WS_STATUS_DOT[currentWorkspace?.status || 'active'] || 'bg-emerald-500'
                          }`}
                        />
                        <span>{WS_STATUS_LABEL[currentWorkspace?.status || 'active'] || 'Active'}</span>
                        <span>•</span>
                        <span className="truncate">{currentWorkspace?.role_name || 'Member'}</span>
                      </p>
                    </div>
                  </div>
                  <IconChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${wsDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {wsDropdownOpen && (
                  <div className="absolute left-0 right-0 z-50 mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#131929]">
                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Workspaces
                    </p>
                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
                      {workspaces.map((ws) => (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => handleSwitchWorkspace(ws.id)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                            ws.id === currentWorkspace?.id
                              ? 'bg-indigo-50 font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                WS_STATUS_DOT[ws.status || 'active'] || 'bg-emerald-500'
                              }`}
                            />
                            <span className="truncate">{ws.name}</span>
                          </span>
                          <span className="ml-2 shrink-0 text-[10px] text-slate-400">{ws.role_name}</span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 space-y-0.5 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setWsDropdownOpen(false);
                          setCreateWsOpen(true);
                        }}
                        className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#6b5ce7] hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
                      >
                        <IconPlus className="h-3.5 w-3.5" />
                        New Workspace
                      </button>
                      <Link
                        href="/workspaces"
                        onClick={() => {
                          setWsDropdownOpen(false);
                          onCloseMobile?.();
                        }}
                        className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                      >
                        <IconLayers className="h-3.5 w-3.5 text-slate-400" />
                        Manage Workspaces
                      </Link>
                      {canViewCredentials && (
                        <Link
                          href={`/workspaces/${currentWorkspace.id}/credentials`}
                          onClick={() => {
                            setWsDropdownOpen(false);
                            onCloseMobile?.();
                          }}
                          className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                        >
                          <IconKey className="h-3.5 w-3.5 text-slate-400" />
                          Credentials Vault
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SCROLLABLE NAV + CLICKUP SPACES/PROJECTS TREE */}
          <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
            {/* Core Views */}
            <ul className="space-y-0.5">
              {coreNav.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const badge = item.badgeKey === 'unread_count' && unreadCount > 0 ? unreadCount : null;

                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={() => onCloseMobile?.()}
                      title={item.label}
                      className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                        active
                          ? 'bg-indigo-50/90 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? 'text-[#5b4ee4] dark:text-indigo-300'
                              : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'
                          }`}
                        />
                        <span className={sidebarToggle ? 'lg:hidden' : ''}>{item.label}</span>
                      </span>
                      {badge && !sidebarToggle && (
                        <span className="rounded-full bg-[#5b4ee4] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Spaces / Projects & Nested Lists Tree */}
            {!sidebarToggle && (
              <div>
                <div className="mb-1.5 flex items-center justify-between px-2">
                  <Link
                    href="/projects"
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    Projects
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCreateProjOpen(true)}
                    title="New Project"
                    className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-0.5">
                  {sidebarProjects.map((project) => {
                    const projectActive = currentPath === `/projects/${project.id}` && !activeListQuery;
                    const projectInPath = currentPath === `/projects/${project.id}`;
                    const expanded = expandedProjects.includes(project.id);

                    return (
                      <div key={project.id}>
                        <div
                          className={`group flex items-center justify-between rounded-lg px-1.5 py-1.5 text-[13px] transition ${
                            projectActive
                              ? 'bg-indigo-50/90 font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                              : projectInPath
                                ? 'bg-slate-100/70 font-medium text-slate-900 dark:bg-white/[0.04] dark:text-white'
                                : 'text-slate-700 hover:bg-slate-100/70 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleProjectExpand(project.id)}
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10"
                              aria-label="Toggle project lists"
                            >
                              {expanded ? (
                                <IconChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <IconChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <Link
                              href={`/projects/${project.id}`}
                              onClick={() => onCloseMobile?.()}
                              className="flex min-w-0 flex-1 items-center gap-2 py-0.5"
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                                style={{ backgroundColor: project.color || '#7b68ee' }}
                              />
                              <span className="truncate">{project.name}</span>
                            </Link>
                          </div>

                          <span className="ml-1.5 text-[11px] font-medium text-slate-400">
                            {project.open_tasks_count ?? 0}
                          </span>
                        </div>

                        {expanded && (project.lists || []).length > 0 && (
                          <ul className="ml-5 mt-0.5 space-y-0.5 border-l border-slate-200/80 pl-2 dark:border-slate-800">
                            {project.lists.map((list) => {
                              const listActive =
                                currentPath === `/projects/${project.id}` && String(activeListQuery) === String(list.id);

                              return (
                                <li key={list.id}>
                                  <Link
                                    href={`/projects/${project.id}?list_id=${list.id}`}
                                    onClick={() => onCloseMobile?.()}
                                    className={`flex items-center justify-between rounded-md px-2 py-1 text-xs transition ${
                                      listActive
                                        ? 'bg-indigo-50 font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                                        : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-200'
                                    }`}
                                  >
                                    <span className="flex min-w-0 items-center gap-1.5">
                                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600" />
                                      <span className="truncate">{list.name}</span>
                                    </span>
                                    <span className="ml-1 text-[10px] text-slate-400">{list.open_tasks_count ?? 0}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}

                  {sidebarProjects.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setCreateProjOpen(true)}
                      className="flex w-full items-center gap-2 rounded-lg border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-500 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-800 dark:text-slate-400"
                    >
                      <IconPlus className="h-3.5 w-3.5" /> Create your first project
                    </button>
                  )}
                </div>
              </div>
            )}

            {sidebarToggle && (
              <div className="flex justify-center">
                <Link
                  href="/projects"
                  title="Projects"
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    isActive('/projects')
                      ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <IconFolder className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Workspace Admin Links */}
        <div className="border-t border-slate-100 px-2.5 py-2.5 dark:border-slate-800/80">
          <div className="space-y-0.5">
            <Link
              href="/projects"
              onClick={() => onCloseMobile?.()}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                currentPath === '/projects'
                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
              }`}
            >
              <IconFolder className="h-4 w-4 shrink-0 text-slate-400" />
              <span className={sidebarToggle ? 'lg:hidden' : ''}>All Projects</span>
            </Link>
            <Link
              href="/workspaces"
              onClick={() => onCloseMobile?.()}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                currentPath === '/workspaces'
                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
              }`}
            >
              <IconLayers className="h-4 w-4 shrink-0 text-slate-400" />
              <span className={sidebarToggle ? 'lg:hidden' : ''}>Workspaces</span>
            </Link>
            {canViewCredentials && (
              <Link
                href={`/workspaces/${currentWorkspace.id}/credentials`}
                onClick={() => onCloseMobile?.()}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  currentPath.includes('/credentials')
                    ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                }`}
              >
                <IconKey className="h-4 w-4 shrink-0 text-slate-400" />
                <span className={sidebarToggle ? 'lg:hidden' : ''}>Credentials Vault</span>
              </Link>
            )}
            {canViewReports && (
              <Link
                href="/reports"
                onClick={() => onCloseMobile?.()}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  isActive('/reports')
                    ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                }`}
              >
                <IconGrid className="h-4 w-4 shrink-0 text-slate-400" />
                <span className={sidebarToggle ? 'lg:hidden' : ''}>Reports</span>
              </Link>
            )}
            <Link
              href="/settings/workspace"
              onClick={() => onCloseMobile?.()}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                isActive('/settings')
                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
              }`}
            >
              <IconSettings className="h-4 w-4 shrink-0 text-slate-400" />
              <span className={sidebarToggle ? 'lg:hidden' : ''}>Workspace Settings</span>
            </Link>
            {isPlatformAdmin && (
              <Link
                href="/users"
                onClick={() => onCloseMobile?.()}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  isActive('/users')
                    ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                }`}
              >
                <IconUsers className="h-4 w-4 shrink-0 text-slate-400" />
                <span className={sidebarToggle ? 'lg:hidden' : ''}>Users &amp; Team</span>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Create Workspace Modal */}
      <Modal
        isOpen={createWsOpen}
        onClose={() => setCreateWsOpen(false)}
        title="Create Workspace"
        subtitle="Isolate client projects, lists, tasks, and team permissions."
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Workspace Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={wsForm.data.name}
              onChange={(e) => wsForm.setData('name', e.target.value)}
              placeholder="e.g. CyberWrath Client Ops"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Status</label>
            <select
              value={wsForm.data.status}
              onChange={(e) => wsForm.setData('status', e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
            <textarea
              rows={2}
              value={wsForm.data.description}
              onChange={(e) => wsForm.setData('description', e.target.value)}
              placeholder="Optional summary..."
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateWsOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={wsForm.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              Create Workspace
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Create Project Modal from Sidebar */}
      <Modal
        isOpen={createProjOpen}
        onClose={() => setCreateProjOpen(false)}
        title="New Project"
        subtitle="Creates a project space with default lists ready for tasks."
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Project Name *</label>
              <input
                type="text"
                required
                autoFocus
                value={projForm.data.name}
                onChange={(e) => projForm.setData('name', e.target.value)}
                placeholder="e.g. Website Rebuild"
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Color</label>
              <input
                type="color"
                value={projForm.data.color}
                onChange={(e) => projForm.setData('color', e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-xl border border-slate-300 bg-transparent p-1 dark:border-slate-700"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
            <textarea
              rows={2}
              value={projForm.data.description}
              onChange={(e) => projForm.setData('description', e.target.value)}
              placeholder="Goals, deliverables, or client notes..."
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateProjOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={projForm.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
