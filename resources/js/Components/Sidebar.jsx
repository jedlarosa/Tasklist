import { useRef, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import useClickOutside from '../lib/useClickOutside';
import {
  IconCalendar,
  IconCheckSquare,
  IconChevronDown,
  IconFolder,
  IconGrid,
  IconInbox,
  IconList,
  IconMenuDots,
  IconPlus,
  IconSettings,
  IconUsers,
} from './Icons';

const navItems = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: IconGrid },
  { key: 'my-tasks', label: 'My Tasks', href: '/my-tasks', icon: IconCheckSquare },
  { key: 'inbox', label: 'Inbox', href: '/inbox', icon: IconInbox, badgeKey: 'unread_count' },
  { key: 'projects', label: 'Projects', href: '/projects', icon: IconFolder },
  { key: 'tasks', label: 'All Tasks', href: '/tasks', icon: IconList },
  { key: 'calendar', label: 'Calendar', href: '/calendar', icon: IconCalendar },
  { key: 'settings', label: 'Settings', href: '/settings/workspace', icon: IconSettings },
  { key: 'crud', label: 'Team Directory', href: '/crud', icon: IconUsers },
];

export default function Sidebar({ sidebarToggle }) {
  const { url, props } = usePage();
  const currentPath = url.split('?')[0];
  const workspace = props.workspace;
  const currentWorkspace = workspace?.current;
  const workspaces = workspace?.list || [];
  const unreadCount = props.notifications?.unread_count || 0;

  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const wsRef = useRef(null);

  useClickOutside(wsRef, () => setWsDropdownOpen(false), wsDropdownOpen);

  const { data, setData, post, processing, reset } = useForm({
    name: '',
    description: '',
  });

  const isActive = (href) => currentPath === href || currentPath.startsWith(`${href}/`);

  const handleSwitchWorkspace = (workspaceId) => {
    setWsDropdownOpen(false);
    router.post(`/workspaces/${workspaceId}/switch`);
  };

  const handleCreateWorkspace = (e) => {
    e.preventDefault();
    post('/workspaces', {
      onSuccess: () => {
        reset();
        setCreateModalOpen(false);
      },
    });
  };

  return (
    <>
      <aside
        className={`sidebar fixed left-0 top-0 z-9999 flex h-screen w-[280px] flex-col justify-between overflow-y-hidden border-r border-gray-200/80 bg-white px-4 dark:border-gray-800 dark:bg-[#0b0f19] lg:static lg:translate-x-0 ${
          sidebarToggle ? 'translate-x-0 lg:w-[86px]' : '-translate-x-full'
        }`}
      >
        <div>
          {/* CYBERWRATH BRAND HEADER */}
          <div
            className={`sidebar-header flex items-center gap-2 pb-5 pt-6 ${
              sidebarToggle ? 'justify-center' : 'justify-between px-1'
            }`}
          >
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-indigo-500 to-sky-500 text-sm font-black tracking-tight text-white shadow-md shadow-brand-500/25">
                CW
              </div>
              {!sidebarToggle && (
                <div className="leading-tight">
                  <span className="block text-base font-bold tracking-tight text-gray-900 dark:text-white">
                    CyberWrath
                  </span>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-500 dark:text-sky-400">
                    Project Ops
                  </span>
                </div>
              )}
            </Link>
          </div>

          {/* WORKSPACE SWITCHER */}
          {!sidebarToggle && currentWorkspace && (
            <div ref={wsRef} className="relative mb-5">
              <button
                type="button"
                onClick={() => setWsDropdownOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50/80 px-3 py-2.5 text-left transition hover:border-brand-300 hover:bg-white dark:border-gray-800 dark:bg-white/[0.03] dark:hover:border-brand-500/40"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                      {currentWorkspace.name}
                    </p>
                    <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                      {currentWorkspace.role_name || 'Member'}
                    </p>
                  </div>
                </div>
                <IconChevronDown className={`shrink-0 text-gray-400 transition ${wsDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {wsDropdownOpen && (
                <div className="absolute left-0 right-0 z-50 mt-2 rounded-xl border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-800 dark:bg-[#111827]">
                  <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Switch Workspace
                  </p>
                  <div className="max-h-48 space-y-1 overflow-y-auto">
                    {workspaces.map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => handleSwitchWorkspace(ws.id)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                          ws.id === currentWorkspace.id
                            ? 'bg-brand-50 font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                            : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                        }`}
                      >
                        <span className="truncate">{ws.name}</span>
                        <span className="ml-2 text-[11px] text-gray-400">{ws.role_name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 border-t border-gray-100 pt-2 dark:border-gray-800">
                    <button
                      type="button"
                      onClick={() => {
                        setWsDropdownOpen(false);
                        setCreateModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/10"
                    >
                      <IconPlus className="h-4 w-4" />
                      Create Workspace
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
            <nav>
              <div>
                <h3 className="mb-2.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <span className={`menu-group-title ${sidebarToggle ? 'lg:hidden' : ''}`}>Navigation</span>
                  <IconMenuDots
                    className={`mx-auto fill-current menu-group-icon ${
                      sidebarToggle ? 'hidden lg:block' : 'hidden'
                    }`}
                  />
                </h3>

                <ul className="mb-6 flex flex-col gap-1">
                  {navItems.map((item) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;
                    const badge = item.badgeKey === 'unread_count' && unreadCount > 0 ? unreadCount : null;

                    return (
                      <li key={item.key}>
                        <Link
                          href={item.href}
                          className={`menu-item group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                            active
                              ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                              : 'text-gray-600 hover:bg-gray-100/80 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.04] dark:hover:text-gray-200'
                          }`}
                        >
                          {active && (
                            <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-brand-500" />
                          )}
                          <span className="flex items-center gap-3">
                            <Icon className={`h-5 w-5 ${active ? 'text-brand-500 dark:text-brand-400' : 'text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300'}`} />
                            <span className={`menu-item-text ${sidebarToggle ? 'lg:hidden' : ''}`}>
                              {item.label}
                            </span>
                          </span>
                          {badge && !sidebarToggle && (
                            <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-bold text-white">
                              {badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </nav>
          </div>
        </div>

        {/* Agency Footer */}
        {!sidebarToggle && (
          <div className="border-t border-gray-100 py-4 dark:border-gray-800/80">
            <a
              href="https://cyberwrath.tech"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2.5 text-xs transition hover:bg-gray-100 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
            >
              <div>
                <p className="font-semibold text-gray-800 dark:text-gray-200">cyberwrath.tech</p>
                <p className="text-[11px] text-gray-400">Agency Delivery Suite</p>
              </div>
              <span className="text-brand-500">↗</span>
            </a>
          </div>
        )}
      </aside>

      {createModalOpen && (
        <div className="fixed inset-0 z-999999 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-[#111827]">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Create Workspace</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Each workspace isolates client projects, lists, tasks, and team roles.
            </p>
            <form onSubmit={handleCreateWorkspace} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  value={data.name}
                  onChange={(e) => setData('name', e.target.value)}
                  placeholder="e.g. CyberWrath Client Ops"
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3.5 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={data.description}
                  onChange={(e) => setData('description', e.target.value)}
                  placeholder="Optional description..."
                  className="w-full rounded-lg border border-gray-300 bg-transparent p-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
