import { Head, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import { Avatar } from '../../Components/UI/Avatar';

export default function Edit({ user }) {
  const profileForm = useForm({
    name: user.name || '',
    username: user.username || '',
    email: user.email || '',
  });

  const passwordForm = useForm({
    current_password: '',
    password: '',
    password_confirmation: '',
  });

  return (
    <AuthenticatedLayout>
      <Head title="Profile Settings" />
      <main className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-3.5">
            <Avatar user={user} size="lg" />
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{user.name}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.email} •{' '}
                {user.email_verified_at ? (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">Verified</span>
                ) : (
                  <span className="font-semibold text-amber-600">Unverified</span>
                )}
              </p>
            </div>
          </div>
          {!user.email_verified_at && (
            <button
              type="button"
              onClick={() => router.post('/email/verification-notification')}
              className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
            >
              Send Verification Email
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              profileForm.put('/profile');
            }}
            className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Personal Information</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Name</label>
              <input
                type="text"
                value={profileForm.data.name}
                onChange={(e) => profileForm.setData('name', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
              />
              {profileForm.errors.name && <p className="mt-1 text-xs text-rose-500">{profileForm.errors.name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Username</label>
              <input
                type="text"
                value={profileForm.data.username}
                onChange={(e) => profileForm.setData('username', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
              />
              {profileForm.errors.username && <p className="mt-1 text-xs text-rose-500">{profileForm.errors.username}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Email</label>
              <input
                type="email"
                value={profileForm.data.email}
                onChange={(e) => profileForm.setData('email', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
              />
              {profileForm.errors.email && <p className="mt-1 text-xs text-rose-500">{profileForm.errors.email}</p>}
            </div>
            <button
              type="submit"
              disabled={profileForm.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
            >
              Save Profile
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              passwordForm.put('/profile/password', { onSuccess: () => passwordForm.reset() });
            }}
            className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Change Password</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Current Password</label>
              <input
                type="password"
                value={passwordForm.data.current_password}
                onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
              />
              {passwordForm.errors.current_password && (
                <p className="mt-1 text-xs text-rose-500">{passwordForm.errors.current_password}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">New Password</label>
              <input
                type="password"
                value={passwordForm.data.password}
                onChange={(e) => passwordForm.setData('password', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
              />
              {passwordForm.errors.password && <p className="mt-1 text-xs text-rose-500">{passwordForm.errors.password}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Confirm New Password</label>
              <input
                type="password"
                value={passwordForm.data.password_confirmation}
                onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={passwordForm.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
            >
              Update Password
            </button>
          </form>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
