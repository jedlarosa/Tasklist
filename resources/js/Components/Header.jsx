import { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { useTheme } from '../lib/ThemeContext';
import useClickOutside from '../lib/useClickOutside';
import {
  IconBell,
  IconChevronDown,
  IconClose,
  IconHamburger,
  IconLogout,
  IconMenuDots,
  IconMenuLines,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSun,
  IconUsers,
} from './Icons';

export default function Header({ sidebarToggle, onToggleSidebar }) {
  const { auth, notifications: notifProps } = usePage().props;
  const user = auth?.user;
  const { isDark, toggle } = useTheme();

  const [menuToggle, setMenuToggle] = useState(false);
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
    if (searchValue.trim()) {
      router.get('/tasks', { search: searchValue.trim() });
    }
  };

  const avatar = user?.profile_picture ? `/storage/${user.profile_picture}` : null;

  const logout = () => {
    router.post('/logout');
  };

  return (
    <header className="sticky top-0 z-99999 flex w-full border-gray-200/80 bg-white/90 backdrop-blur-md lg:border-b dark:border-gray-800 dark:bg-[#0b0f19]/90">
      <div className="flex grow flex-col items-center justify-between lg:flex-row lg:px-6">
        <div className="flex w-full items-center justify-between gap-2 border-b border-gray-200 px-3 py-3 sm:gap-4 lg:justify-normal lg:border-b-0 lg:px-0 lg:py-3.5 dark:border-gray-800">
          <button
            onClick={onToggleSidebar}
            className="z-99999 flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition hover:bg-gray-100 lg:h-10 lg:w-10 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <IconHamburger className="hidden fill-current lg:block" />
            <IconMenuLines className={`fill-current lg:hidden ${sidebarToggle ? 'hidden' : 'block'}`} />
            <IconClose className={`fill-current ${sidebarToggle ? 'block lg:hidden' : 'hidden'}`} />
          </button>

          <Link href="/dashboard" className="font-bold text-gray-900 lg:hidden dark:text-white">
            CyberWrath
          </Link>

          <button
            onClick={() => setMenuToggle((value) => !value)}
            className="z-99999 flex h-10 w-10 items-center justify-center rounded-xl text-gray-700 hover:bg-gray-100 lg:hidden dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <IconMenuDots className="fill-current" />
          </button>

          <div className="hidden lg:block">
            <form onSubmit={handleSearch}>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                  <IconSearch />
                </span>
                <input
                  ref={searchRef}
                  type="text"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="Search tasks, sprints, deliverables..."
                  id="search-input"
                  className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2 pl-10 pr-16 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-400 focus:bg-white focus:outline-hidden xl:w-[400px] dark:border-gray-800 dark:bg-white/[0.03] dark:text-white/90 dark:placeholder:text-white/30"
                />
                <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-400 dark:border-gray-700 dark:bg-gray-800">
                  Ctrl+K
                </kbd>
              </div>
            </form>
          </div>
        </div>

        <div
          className={`w-full items-center justify-between gap-3 px-5 py-3 lg:flex lg:justify-end lg:px-0 ${
            menuToggle ? 'flex' : 'hidden'
          }`}
        >
          <div className="flex items-center gap-2">
            <Link
              href="/tasks"
              className="hidden items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-600 sm:inline-flex"
            >
              <IconPlus className="h-3.5 w-3.5" /> Tasks
            </Link>

            <button
              onClick={toggle}
              aria-label="Toggle dark mode"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <IconSun className={`hidden fill-current ${isDark ? 'block' : ''}`} />
              <IconMoon className={`fill-current ${isDark ? 'hidden' : ''}`} />
            </button>

            <div ref={notifRef} className="relative">
              <button
                onClick={toggleNotifications}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
              >
                <IconBell />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-3 flex w-[340px] flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-xl dark:border-gray-800 dark:bg-[#111827]">
                  <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-2 dark:border-gray-800">
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">Notifications</span>
                    <Link href="/inbox" className="text-xs font-medium text-brand-500 hover:underline">
                      Open Inbox
                    </Link>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {notifItems.length === 0 ? (
                      <p className="py-6 text-center text-xs text-gray-500 dark:text-gray-400">
                        You are all caught up.
                      </p>
                    ) : (
                      notifItems.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.read_at && markRead(n.id)}
                          className={`cursor-pointer rounded-lg p-2.5 text-xs transition ${
                            n.read_at
                              ? 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-800'
                              : 'bg-brand-50/70 font-medium text-gray-800 dark:bg-brand-500/15 dark:text-gray-200'
                          }`}
                        >
                          <p>{n.data?.message}</p>
                          <span className="mt-1 block text-[11px] text-gray-400">
                            {new Date(n.created_at).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setDropdownOpen((value) => !value)}
              className="flex items-center gap-2.5 rounded-xl border border-transparent px-2 py-1 text-gray-700 transition hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/[0.04]"
            >
              {avatar ? (
                <img src={avatar} alt="User" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-sky-500 text-xs font-bold text-white">
                  {(user?.name || 'U').charAt(0).toUpperCase()}
                </span>
              )}

              <span className="hidden text-sm font-medium sm:block">
                {user?.username ?? user?.name ?? 'User'}
              </span>

              <IconChevronDown className={`text-gray-400 transition ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-3 flex w-[250px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-xl dark:border-gray-800 dark:bg-[#111827]">
                <div className="px-2 pb-2">
                  <span className="block text-sm font-semibold text-gray-900 dark:text-white">
                    {user?.name ?? 'NAME'}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">
                    {user?.email ?? 'EMAIL'}
                  </span>
                </div>

                <ul className="flex flex-col gap-1 border-y border-gray-100 py-2 dark:border-gray-800">
                  <li>
                    <Link
                      href="/profile"
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                    >
                      <IconUsers className="h-4 w-4 text-gray-400" />
                      Profile & Password
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/settings/workspace"
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5"
                    >
                      <IconSettings className="h-4 w-4 text-gray-400" />
                      Workspace Settings
                    </Link>
                  </li>
                </ul>

                <button
                  onClick={logout}
                  className="mt-2 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <IconLogout className="h-4 w-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
