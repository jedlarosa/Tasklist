import { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';
import { useTheme } from '../../lib/ThemeContext';
import { IconEye, IconEyeOff, IconMoon, IconSun } from '../../Components/Icons';

const capabilities = [
  'Web & Mobile Delivery',
  'AI Automation Sprints',
  'Client Retainer Ops',
  'Role-Based Access Control',
];

export default function Login() {
  const { isDark, toggle } = useTheme();
  const [showPassword, setShowPassword] = useState(false);

  const { data, setData, post, processing, errors, reset } = useForm({
    username: '',
    password: '',
  });

  const submit = (event) => {
    event.preventDefault();

    post('/login', {
      onFinish: () => reset('password'),
    });
  };

  return (
    <GuestLayout>
      <Head title="Sign In" />

      <div className="relative z-1 bg-white dark:bg-[#0b0f19]">
        <div className="relative flex min-h-screen w-full flex-col justify-center lg:flex-row">
          {/* Form */}
          <div className="flex w-full flex-1 flex-col justify-center px-6 py-12 lg:w-1/2">
            <div className="mx-auto w-full max-w-md">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-indigo-500 to-sky-500 text-sm font-black text-white shadow-lg shadow-brand-500/25">
                  CW
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900 dark:text-white">CyberWrath Projects</h1>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Sign in to your delivery workspace</p>
                </div>
              </div>

              {errors.username && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                  {errors.username}
                </div>
              )}

              <form onSubmit={submit} className="space-y-5">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Username or Email<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="username"
                    name="username"
                    value={data.username}
                    onChange={(event) => setData('username', event.target.value)}
                    placeholder="admin or admin@taskflow.local"
                    className="h-11 w-full rounded-xl border border-gray-300 bg-transparent px-4 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-white/[0.03] dark:text-white/90"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Password<span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      name="password"
                      id="password"
                      value={data.password}
                      onChange={(event) => setData('password', event.target.value)}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      className="h-11 w-full rounded-xl border border-gray-300 bg-transparent py-2.5 pl-4 pr-11 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-white/[0.03] dark:text-white/90"
                    />
                    <span
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-4 top-1/2 z-30 -translate-y-1/2 cursor-pointer text-gray-500 dark:text-gray-400"
                    >
                      {showPassword ? <IconEyeOff className="fill-current" /> : <IconEye className="fill-current" />}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={processing}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-brand-500 to-indigo-600 px-4 text-sm font-semibold text-white shadow-md shadow-brand-500/20 transition hover:from-brand-600 hover:to-indigo-700 disabled:opacity-70"
                >
                  Sign In
                </button>

                <div className="flex items-center justify-between text-sm">
                  <Link href="/forgot-password" className="font-medium text-brand-500 hover:underline">
                    Forgot password?
                  </Link>
                  <Link href="/register" className="font-medium text-brand-500 hover:underline">
                    Create account
                  </Link>
                </div>
              </form>
            </div>
          </div>

          {/* CyberWrath Showcase Panel */}
          <div className="relative hidden overflow-hidden bg-[#070b14] lg:flex lg:w-1/2 lg:items-center lg:justify-center">
            <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />

            <div className="relative z-10 max-w-md px-10 text-center">
              <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-sky-400">
                cyberwrath.tech
              </div>
              <h2 className="text-3xl font-bold tracking-tight text-white">
                Built for high-velocity digital &amp; AI project delivery.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-gray-400">
                Centralize client workspaces, engineering sprints, Kanban boards, deadlines, and team permissions in one unified command center.
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-2.5">
                {capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-gray-300"
                  >
                    {cap}
                  </span>
                ))}
              </div>

              <div className="mt-10">
                <a
                  href="https://cyberwrath.tech"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white hover:text-gray-900"
                >
                  Visit cyberwrath.tech ↗
                </a>
              </div>
            </div>
          </div>

          {/* Dark Mode Toggler */}
          <div className="fixed bottom-6 right-6 z-50 hidden sm:block">
            <button
              onClick={toggle}
              aria-label="Toggle dark mode"
              className="inline-flex size-12 items-center justify-center rounded-full bg-brand-500 text-white shadow-lg transition hover:bg-brand-600"
            >
              <IconSun className={`fill-current ${isDark ? 'block' : 'hidden'}`} />
              <IconMoon className={`fill-current ${isDark ? 'hidden' : 'block'}`} />
            </button>
          </div>
        </div>
      </div>
    </GuestLayout>
  );
}
