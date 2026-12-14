import { Head, router, useForm, usePage } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';

export default function VerifyEmail() {
  const { auth, flash } = usePage().props;
  const { post, processing } = useForm({});

  const resend = (e) => {
    e.preventDefault();
    post('/email/verification-notification');
  };

  return (
    <GuestLayout>
      <Head title="Verify Email" />
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6 dark:bg-[#0b0f19]">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-800 dark:bg-[#111827]">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-sm font-black text-white">
            CW
          </div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Verify your email address</h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            We sent a verification link to <strong className="text-gray-800 dark:text-gray-200">{auth?.user?.email}</strong>.
            Please check your inbox and click the link to verify your account.
          </p>

          {flash?.success && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              {flash.success}
            </div>
          )}

          <form onSubmit={resend} className="mt-6 space-y-3">
            <button
              type="submit"
              disabled={processing}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-brand-500 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {processing ? 'Sending...' : 'Resend Verification Email'}
            </button>
            <button
              type="button"
              onClick={() => router.post('/logout')}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Log Out
            </button>
          </form>
        </div>
      </div>
    </GuestLayout>
  );
}
