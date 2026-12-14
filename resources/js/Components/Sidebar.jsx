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
  { key: 'crud', label: 'Users', href: '/crud', icon: IconUsers },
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
        className={`sidebar fixed left-0 top-0 z-9999 flex h-screen w-[290px] flex-col overflow-y-hidden border-r border-gray-200 bg-white px-5 dark:border-gray-800 dark:bg-black lg:static lg:translate-x-0 ${
          sidebarToggle ? 'translate-x-0 lg:w-[90px]' : '-translate-x-full'
        }`}
      >
        {/* SIDEBAR HEADER */}
        <div
          className={`sidebar-header flex items-center gap-2 pb-5 pt-7 ${
            sidebarToggle ? 'justify-center' : 'justify-between'
          }`}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 font-bold text-white shadow-sm">
              TF
            </div>
            <span className={`text-xl font-bold tracking-tight text-gray-900 dark:text-white ${sidebarToggle ? 'hidden' : ''}`}>
              TaskFlow
            </span>
          </Link>
        </div>

        {/* WORKSPACE SWITCHER */}
        {!sidebarToggle && currentWorkspace && (
          <div ref={wsRef} className="relative mb-6">
            <button
              type="button"
              onClick={() => setWsDropdownOpen((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-left transition hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-gray-800"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                  {currentWorkspace.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {currentWorkspace.role_name || 'Member'}
                </p>
              </div>
              <IconChevronDown className={`shrink-0 text-gray-500 transition ${wsDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {wsDropdownOpen && (
              <div className="absolute left-0 right-0 z-50 mt-2 rounded-xl border border-gray-200 bg-white p-2 shadow-lg dark:border-gray-800 dark:bg-gray-900">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Workspaces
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
                      <span className="ml-2 text-xs text-gray-400">{ws.role_name}</span>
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
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/10"
                  >
                    <IconPlus className="h-4 w-4" />
                    New Workspace
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
          <nav>
            <div>
              <h3 className="mb-3 text-xs uppercase leading-[20px] text-gray-400">
                <span className={`menu-group-title ${sidebarToggle ? 'lg:hidden' : ''}`}>MENU</span>
                <IconMenuDots
                  className={`mx-auto fill-current menu-group-icon ${
                    sidebarToggle ? 'hidden lg:block' : 'hidden'
                  }`}
                />
              </h3>

              <ul className="mb-6 flex flex-col gap-1.5">
                {navItems.map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  const badge = item.badgeKey === 'unread_count' && unreadCount > 0 ? unreadCount : null;

                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        className={`menu-item group flex items-center justify-between ${active ? 'menu-item-active' : 'menu-item-inactive'}`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className={active ? 'menu-item-icon-active' : 'menu-item-icon-inactive'} />
                          <span className={`menu-item-text ${sidebarToggle ? 'lg:hidden' : ''}`}>
                            {item.label}
                          </span>
                        </span>
                        {badge && !sidebarToggle && (
                          <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-semibold text-white">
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
      </aside>

      {createModalOpen && (
        <div className="fixed inset-0 z-999999 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Create Workspace</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Each workspace has isolated projects, lists, tasks, and members.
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
                  placeholder="e.g. Engineering Team"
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
