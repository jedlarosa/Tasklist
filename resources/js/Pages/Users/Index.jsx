import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import { Avatar } from '../../Components/UI/Avatar';
import { IconEdit, IconPlus, IconSearch, IconShield, IconTrash, IconUsers } from '../../Components/Icons';

const ROLE_STYLES = {
  admin: 'bg-indigo-50 text-[#5b4ee4] border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  manager: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  user: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export default function Index({ users, filters = {}, stats = {} }) {
  const [search, setSearch] = useState(filters.search || '');
  const [roleFilter, setRoleFilter] = useState(filters.role || 'all');

  const applyFilters = (nextSearch = search, nextRole = roleFilter) => {
    router.get(
      '/users',
      {
        search: nextSearch || undefined,
        role: nextRole && nextRole !== 'all' ? nextRole : undefined,
      },
      { preserveState: true, replace: true }
    );
  };

  const handleDelete = (user) => {
    if (confirm(`Remove user "${user.name}" (@${user.username}) from the platform?`)) {
      router.delete(`/users/${user.id}`);
    }
  };

  const statItems = [
    { label: 'Total Accounts', value: stats.total ?? users.total ?? users.data?.length ?? 0, dot: 'bg-indigo-500' },
    { label: 'Platform Admins', value: stats.admins ?? 0, dot: 'bg-violet-500' },
    { label: 'Verified Emails', value: stats.verified ?? 0, dot: 'bg-emerald-500' },
    { label: 'Pending Verify', value: stats.unverified ?? 0, dot: 'bg-amber-500' },
  ];

  return (
    <AuthenticatedLayout>
      <Head title="Team & User Directory" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] to-[#4c3fd3] text-white shadow-xs">
              <IconUsers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Users &amp; Team Directory
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage CyberWrath TaskFlow accounts, verification status, and global roles.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/workspaces"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.03] dark:text-slate-200"
            >
              Manage Workspaces
            </Link>
            <Link
              href="/users/create"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3]"
            >
              <IconPlus className="h-3.5 w-3.5" /> Add User
            </Link>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {statItems.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{item.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Filter Bar + Table */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyFilters(search, roleFilter);
              }}
              className="relative flex-1 sm:max-w-xs"
            >
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, username, email..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-white/[0.03] dark:text-white"
              />
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              {['all', 'admin', 'manager', 'user'].map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setRoleFilter(role);
                    applyFilters(search, role);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    roleFilter === role
                      ? 'bg-[#5b4ee4] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300'
                  }`}
                >
                  {role === 'all' ? 'All Roles' : role}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                {(users.data || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-400">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  users.data.map((user) => (
                    <tr key={user.id} className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar user={user} size="md" />
                          <div>
                            <Link
                              href={`/users/${user.id}`}
                              className="font-semibold text-slate-900 hover:text-[#5b4ee4] dark:text-white dark:hover:text-indigo-300"
                            >
                              {user.name}
                            </Link>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              @{user.username} • {user.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            ROLE_STYLES[user.role] || ROLE_STYLES.user
                          }`}
                        >
                          <IconShield className="h-3 w-3" />
                          {user.role || 'user'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {user.email_verified_at ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                        <span>{user.workspaces_count ?? 0} workspaces</span>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-600">•</span>
                        <span>{user.assigned_tasks_count ?? 0} tasks</span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">
                        {user.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/users/${user.id}`}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-white/[0.05]"
                          >
                            View
                          </Link>
                          <Link
                            href={`/users/${user.id}/edit`}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-[#5b4ee4] hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                          >
                            <IconEdit className="h-3 w-3" /> Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(user)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400"
                          >
                            <IconTrash className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {users.links && users.links.length > 3 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">
                Showing {users.from || 0} to {users.to || 0} of {users.total || 0} users
              </span>
              <div className="flex flex-wrap gap-1">
                {users.links.map((link, idx) =>
                  link.url ? (
                    <Link
                      key={idx}
                      href={link.url}
                      className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                        link.active
                          ? 'bg-[#5b4ee4] text-white'
                          : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {link.label.replace('&laquo;', '«').replace('&raquo;', '»')}
                    </Link>
                  ) : (
                    <span key={idx} className="rounded-lg px-2.5 py-1 text-slate-400">
                      {link.label.replace('&laquo;', '«').replace('&raquo;', '»')}
                    </span>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
