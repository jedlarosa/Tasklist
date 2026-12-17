import { Head, Link } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import UserForm from '../../Components/UserForm';

export default function Edit({ user }) {
  return (
    <AuthenticatedLayout>
      <Head title={`Edit ${user.name}`} />
      <main className="mx-auto w-full max-w-3xl space-y-5 p-4 md:p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Edit User: {user.name}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Update account details, avatar, role, or password.</p>
          </div>
          <Link
            href="/users"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.03] dark:text-slate-200"
          >
            Back to Users
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <UserForm user={user} mode="edit" />
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
