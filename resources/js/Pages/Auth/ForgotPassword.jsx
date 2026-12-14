import { Head, Link, useForm, usePage } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';

export default function ForgotPassword() {
  const { flash } = usePage().props;
  const { data, setData, post, processing, errors } = useForm({ email: '' });

  const submit = (e) => {
    e.preventDefault();
    post('/forgot-password');
  };

  return (
    <GuestLayout>
      <Head title="Forgot Password" />
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-6 dark:bg-gray-900">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-800 dark:bg-gray-950">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Reset Password</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Enter your email address and we will send you a password reset link.
          </p>
          {flash?.success && <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">{flash.success}</p>}

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
              <input
                type="email"
                required
                value={data.email}
                onChange={(e) => setData('email', e.target.value)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3.5 text-sm text-gray-800 dark:border-gray-700 dark:text-white"
              />
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
            </div>

            <button
              type="submit"
              disabled={processing}
              className="flex h-11 w-full items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600"
            >
              Send Reset Link
            </button>
          </form>

          <p className="mt-5 text-center text-sm">
            <Link href="/" className="text-brand-500 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </GuestLayout>
  );
}
