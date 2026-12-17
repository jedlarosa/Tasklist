import { Head, Link } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import { Avatar } from '../../Components/UI/Avatar';
import { IconEdit, IconShield } from '../../Components/Icons';

export default function Show({ user }) {
  return (
    <AuthenticatedLayout>
      <Head title={user.name} />
      <main className="mx-auto w-full max-w-3xl space-y-5 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-4">
            <Avatar user={user} size="lg" />
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{user.name}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                @{user.username} • {user.email}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
                  <IconShield className="h-3 w-3" /> {user.role || 'user'}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    user.email_verified_at
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                  }`}
                >
                  {user.email_verified_at ? 'Email Verified' : 'Unverified'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/users/${user.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
            >
              <IconEdit className="h-3.5 w-3.5" /> Edit User
            </Link>
            <Link
              href="/users"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Back to Users
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Workspaces</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">{user.workspaces_count ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Assigned Tasks</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">{user.assigned_tasks_count ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Projects</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">{user.projects_count ?? 0}</p>
          </div>
        </div>

        {user.workspaces && user.workspaces.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Workspace Memberships</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {user.workspaces.map((ws) => (
                <div key={ws.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{ws.name}</span>
                    <span className="ml-2 text-slate-400">/{ws.slug}</span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {(ws.status || 'active').replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </AuthenticatedLayout>
  );
}
