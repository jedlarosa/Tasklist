import { Head, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';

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
      <main className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
        <FlashMessage />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Profile Settings</h1>
          {!user.email_verified_at && (
            <button
              type="button"
              onClick={() => router.post('/email/verification-notification')}
              className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
            >
              Send Verification Email
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              profileForm.put('/profile');
            }}
            className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Personal Information</h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Name</label>
              <input
                type="text"
                value={profileForm.data.name}
                onChange={(e) => profileForm.setData('name', e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
              />
              {profileForm.errors.name && <p className="mt-1 text-xs text-red-500">{profileForm.errors.name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Username</label>
              <input
                type="text"
                value={profileForm.data.username}
                onChange={(e) => profileForm.setData('username', e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
              />
              {profileForm.errors.username && <p className="mt-1 text-xs text-red-500">{profileForm.errors.username}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
              <input
                type="email"
                value={profileForm.data.email}
                onChange={(e) => profileForm.setData('email', e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
              />
              {profileForm.errors.email && <p className="mt-1 text-xs text-red-500">{profileForm.errors.email}</p>}
            </div>
            <button
              type="submit"
              disabled={profileForm.processing}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
            >
              Save Profile
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              passwordForm.put('/profile/password', { onSuccess: () => passwordForm.reset() });
            }}
            className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Change Password</h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Current Password</label>
              <input
                type="password"
                value={passwordForm.data.current_password}
                onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
              />
              {passwordForm.errors.current_password && (
                <p className="mt-1 text-xs text-red-500">{passwordForm.errors.current_password}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">New Password</label>
              <input
                type="password"
                value={passwordForm.data.password}
                onChange={(e) => passwordForm.setData('password', e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
              />
              {passwordForm.errors.password && <p className="mt-1 text-xs text-red-500">{passwordForm.errors.password}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Confirm New Password</label>
              <input
                type="password"
                value={passwordForm.data.password_confirmation}
                onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={passwordForm.processing}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
            >
              Update Password
            </button>
          </form>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
