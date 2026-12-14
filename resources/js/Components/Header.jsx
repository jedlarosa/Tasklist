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

  const avatar = user?.profile_picture ? `/storage/${user.profile_picture}` : '/images/xiv/xiv.jpg';

  const logout = () => {
    router.post('/logout');
  };

  return (
    <header className="sticky top-0 z-99999 flex w-full border-gray-200 bg-white lg:border-b dark:border-gray-800 dark:bg-gray-900">
      <div className="flex grow flex-col items-center justify-between lg:flex-row lg:px-6">
        <div className="flex w-full items-center justify-between gap-2 border-b border-gray-200 px-3 py-3 sm:gap-4 lg:justify-normal lg:border-b-0 lg:px-0 lg:py-4 dark:border-gray-800">
          <button
            onClick={onToggleSidebar}
            className={`z-99999 flex h-10 w-10 items-center justify-center rounded-lg border-gray-200 text-gray-500 lg:h-11 lg:w-11 lg:border dark:border-gray-800 dark:text-gray-400 ${
              sidebarToggle ? 'bg-gray-100 dark:bg-gray-800 lg:bg-transparent dark:lg:bg-transparent' : ''
            }`}
          >
            <IconHamburger className="hidden fill-current lg:block" />
            <IconMenuLines className={`fill-current lg:hidden ${sidebarToggle ? 'hidden' : 'block'}`} />
            <IconClose className={`fill-current ${sidebarToggle ? 'block lg:hidden' : 'hidden'}`} />
          </button>

          <Link href="/dashboard" className="lg:hidden font-bold text-gray-900 dark:text-white">
            TaskFlow
          </Link>

          <button
            onClick={() => setMenuToggle((value) => !value)}
            className={`z-99999 flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 lg:hidden dark:text-gray-400 dark:hover:bg-gray-800 ${
              menuToggle ? 'bg-gray-100 dark:bg-gray-800' : ''
            }`}
          >
            <IconMenuDots className="fill-current" />
          </button>

          <div className="hidden lg:block">
            <form onSubmit={handleSearch}>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2">
                  <IconSearch className="fill-gray-500 dark:fill-gray-400" />
                </span>
                <input
                  ref={searchRef}
                  type="text"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="Search tasks (Ctrl+K)..."
                  id="search-input"
                  className="dark:bg-dark-900 shadow-theme-xs focus:border-brand-300 focus:ring-brand-500/10 dark:focus:border-brand-800 h-11 w-full rounded-lg border border-gray-200 bg-transparent py-2.5 pl-12 pr-14 text-sm text-gray-800 placeholder:text-gray-400 focus:ring-3 focus:outline-hidden xl:w-[430px] dark:border-gray-800 dark:bg-gray-900 dark:bg-white/[0.03] dark:text-white/90 dark:placeholder:text-white/30"
                />
              </div>
            </form>
          </div>
        </div>

        <div
          className={`shadow-theme-md w-full items-center justify-between gap-4 px-5 py-4 lg:flex lg:justify-end lg:px-0 lg:shadow-none ${
            menuToggle ? 'flex' : 'hidden'
          }`}
        >
          <div className="flex items-center gap-2 2xsm:gap-3">
            {/* Dark Mode Toggler */}
            <button
              onClick={toggle}
              aria-label="Toggle dark mode"
              className="hover:text-dark-900 relative flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <IconSun className={`hidden fill-current ${isDark ? 'block' : ''}`} />
              <IconMoon className={`fill-current ${isDark ? 'hidden' : ''}`} />
            </button>

            {/* Notifications Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                onClick={toggleNotifications}
                aria-label="Notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
              >
                <IconBell />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="shadow-theme-lg dark:bg-gray-dark absolute right-0 mt-[17px] flex w-[340px] flex-col rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800">
                  <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-2 dark:border-gray-800">
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">Notifications</span>
                    <Link href="/inbox" className="text-xs font-medium text-brand-500 hover:underline">
                      View all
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
                              : 'bg-brand-50/70 font-medium text-gray-800 dark:bg-brand-500/10 dark:text-gray-200'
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

          {/* User Area */}
          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setDropdownOpen((value) => !value)}
              className="flex items-center text-gray-700 dark:text-gray-400"
            >
              <span className="mr-3 h-11 w-11 overflow-hidden rounded-full">
                <img src={avatar} alt="User" className="h-full w-full object-cover" />
              </span>

              <span className="text-theme-sm mr-1 block font-medium">
                {user?.username ?? user?.name ?? 'User'}
              </span>

              <IconChevronDown
                className={`stroke-gray-500 dark:stroke-gray-400 ${dropdownOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {dropdownOpen && (
              <div className="shadow-theme-lg dark:bg-gray-dark absolute right-0 mt-[17px] flex w-[260px] flex-col rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800">
                <div>
                  <span className="text-theme-sm block font-medium text-gray-700 dark:text-gray-400">
                    {user?.name ?? 'NAME'}
                  </span>
                  <span className="text-theme-xs mt-0.5 block text-gray-500 dark:text-gray-400">
                    {user?.email ?? 'EMAIL'}
                  </span>
                </div>

                <ul className="flex flex-col gap-1 border-b border-gray-200 pb-3 pt-4 dark:border-gray-800">
                  <li>
                    <Link
                      href="/profile"
                      className="group text-theme-sm flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
                    >
                      <IconUsers className="fill-gray-500 group-hover:fill-gray-700 dark:fill-gray-400 dark:group-hover:fill-gray-300" />
                      Profile & Password
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/settings/workspace"
                      className="group text-theme-sm flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
                    >
                      <IconSettings className="text-gray-500 group-hover:text-gray-700 dark:text-gray-400 dark:group-hover:text-gray-300" />
                      Workspace Settings
                    </Link>
                  </li>
                </ul>

                <button
                  onClick={logout}
                  className="group text-theme-sm mt-3 flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
                >
                  <IconLogout className="fill-gray-500 group-hover:fill-gray-700 dark:group-hover:fill-gray-300" />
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
