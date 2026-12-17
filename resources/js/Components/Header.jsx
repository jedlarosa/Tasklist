import { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useTheme } from '../lib/ThemeContext';
import useClickOutside from '../lib/useClickOutside';
import { Avatar } from './UI/Avatar';
import {
  IconBell,
  IconChevronDown,
  IconClose,
  IconHamburger,
  IconLayers,
  IconLogout,
  IconMenuLines,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSun,
  IconUsers,
} from './Icons';

const WS_STATUS_BADGE = {
  active: { label: 'Active', dot: 'bg-emerald-500' },
  on_hold: { label: 'On Hold', dot: 'bg-amber-500' },
  archived: { label: 'Archived', dot: 'bg-slate-400' },
};

export default function Header({ sidebarToggle, onToggleSidebar }) {
  const { auth, workspace, notifications: notifProps } = usePage().props;
  const user = auth?.user;
  const currentWorkspace = workspace?.current;
  const wsStatus = WS_STATUS_BADGE[currentWorkspace?.status || 'active'] || WS_STATUS_BADGE.active;
  const { isDark, toggle } = useTheme();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(notifProps?.unread_count || 0);
  const [searchValue, setSearchValue] = useState('');

  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const searchRef = useRef(null);

  useClickOutside(dropdownRef, () => setDropdownOpen(false), dropdownOpen);
  useClickOutside(notifRef, () => setNotifOpen(false), notifOpen);

  useEffect(() => {
    setUnreadCount(notifProps?.unread_count || 0);
  }, [notifProps?.unread_count]);

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      try {
        const res = await axios.get('/api/notifications');
        setNotifItems(res.data.data || []);
        setUnreadCount(res.data.unread_count ?? 0);
      } catch {}
    }
  };

  const markRead = async (id) => {
    try {
      await axios.post(`/api/notifications/${id}/read`);
      setNotifItems((items) => items.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
  };

  const handleSearch = (e) => {
    e.preventDefault();
    router.get('/tasks', searchValue.trim() ? { search: searchValue.trim() } : {});
  };

  const logout = () => {
    router.post('/logout');
  };

  return (
    <header className="sticky top-0 z-99999 flex h-14 w-full items-center justify-between border-b border-slate-200/80 bg-white/90 px-3 backdrop-blur-md lg:px-5 dark:border-slate-800/80 dark:bg-[#0d111d]/90">
      <div className="flex items-center gap-2.5">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.06]"
        >
          <IconHamburger className="hidden fill-current lg:block" />
          <IconMenuLines className={`fill-current lg:hidden ${sidebarToggle ? 'hidden' : 'block'}`} />
          <IconClose className={`fill-current ${sidebarToggle ? 'block lg:hidden' : 'hidden'}`} />
        </button>

        <form onSubmit={handleSearch} className="hidden sm:block">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <IconSearch className="h-4 w-4" />
            </span>
            <input
              ref={searchRef}
              type="text"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search tasks, projects, sprints..."
              id="search-input"
              className="h-9 w-64 rounded-lg border border-slate-200 bg-slate-50/80 pl-9 pr-14 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-hidden md:w-80 lg:w-96 dark:border-slate-800 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-slate-500"
            />
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-800">
              Ctrl+K
            </kbd>
          </div>
        </form>

        {currentWorkspace && (
          <Link
            href="/workspaces"
            className="hidden items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 xl:inline-flex dark:border-slate-800 dark:bg-white/[0.03] dark:text-slate-300"
            title="Manage Workspaces & Status"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${wsStatus.dot}`} />
            <span className="max-w-[140px] truncate">{currentWorkspace.name}</span>
            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500 shadow-2xs dark:bg-slate-800 dark:text-slate-400">
              {wsStatus.label}
            </span>
          </Link>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link
          href="/tasks"
          className="hidden items-center gap-1.5 rounded-lg bg-[#5b4ee4] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3] sm:inline-flex"
        >
          <IconPlus className="h-3.5 w-3.5" /> Task Board
        </Link>

        <button
          onClick={toggle}
          aria-label="Toggle dark mode"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:border-slate-800 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
        >
          <IconSun className={`hidden h-4 w-4 fill-current ${isDark ? 'block' : ''}`} />
          <IconMoon className={`h-4 w-4 fill-current ${isDark ? 'hidden' : ''}`} />
        </button>

        {/* Notifications Dropdown */}
        <div ref={notifRef} className="relative">
          <button
            onClick={toggleNotifications}
            aria-label="Notifications"
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:border-slate-800 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <IconBell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2.5 flex w-[340px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-[#131929]">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Notifications
                </span>
                <Link href="/inbox" className="text-xs font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                  Open Inbox
                </Link>
              </div>
              <div className="max-h-72 space-y-1.5 overflow-y-auto">
                {notifItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">You are all caught up.</p>
                ) : (
                  notifItems.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => !n.read_at && markRead(n.id)}
                      className={`cursor-pointer rounded-lg p-2.5 text-xs transition ${
                        n.read_at
                          ? 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                          : 'bg-indigo-50/80 font-medium text-slate-800 dark:bg-indigo-500/15 dark:text-slate-200'
                      }`}
                    >
                      <p>{n.data?.message}</p>
                      <span className="mt-1 block text-[10px] text-slate-400">
                        {new Date(n.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen((value) => !value)}
            className="flex items-center gap-2 rounded-lg border border-transparent px-1.5 py-1 text-slate-700 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
          >
            <Avatar user={user} size="md" />
            <span className="hidden text-xs font-semibold sm:block">
              {user?.username ?? user?.name ?? 'User'}
            </span>
            <IconChevronDown className={`h-3.5 w-3.5 text-slate-400 transition ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2.5 flex w-[240px] flex-col rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-800 dark:bg-[#131929]">
              <div className="px-2 pb-2">
                <span className="block text-xs font-bold text-slate-900 dark:text-white">
                  {user?.name ?? 'User'}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {user?.email ?? ''}
                </span>
              </div>

              <ul className="flex flex-col gap-0.5 border-y border-slate-100 py-1.5 dark:border-slate-800">
                <li>
                  <Link
                    href="/profile"
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                  >
                    <IconUsers className="h-4 w-4 text-slate-400" />
                    Profile &amp; Password
                  </Link>
                </li>
                <li>
                  <Link
                    href="/workspaces"
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                  >
                    <IconLayers className="h-4 w-4 text-slate-400" />
                    Workspaces
                  </Link>
                </li>
                <li>
                  <Link
                    href="/users"
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                  >
                    <IconUsers className="h-4 w-4 text-slate-400" />
                    Users &amp; Team
                  </Link>
                </li>
                <li>
                  <Link
                    href="/settings/workspace"
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                  >
                    <IconSettings className="h-4 w-4 text-slate-400" />
                    Workspace Settings
                  </Link>
                </li>
              </ul>

              <button
                onClick={logout}
                className="mt-1.5 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <IconLogout className="h-4 w-4" />
                Log Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
