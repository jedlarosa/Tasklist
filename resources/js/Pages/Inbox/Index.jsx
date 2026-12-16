import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import { IconCheckCircle, IconInbox } from '../../Components/Icons';

export default function Index({ notifications }) {
  const items = notifications?.data || [];

  return (
    <AuthenticatedLayout>
      <Head title="Inbox" />
      <main className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
              <IconInbox className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Inbox</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">Task assignments, @mentions, and activity alerts.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => router.post('/inbox/read-all')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/[0.04]"
          >
            <IconCheckCircle className="h-3.5 w-3.5 text-emerald-500" /> Mark all as read
          </button>
        </div>

        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111625]">
          {items.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Your inbox is clear.</p>
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`flex items-center justify-between gap-4 px-5 py-4 transition ${
                  n.read_at ? '' : 'bg-indigo-50/50 dark:bg-indigo-500/10'
                }`}
              >
                <div className="min-w-0">
                  <p className={`text-sm ${n.read_at ? 'text-slate-600 dark:text-slate-400' : 'font-semibold text-slate-900 dark:text-white'}`}>
                    {n.data?.message}
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                    {n.data?.project_id && (
                      <Link href={`/projects/${n.data.project_id}`} className="font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                        Open Project →
                      </Link>
                    )}
                  </div>
                </div>
                {!n.read_at && (
                  <button
                    type="button"
                    onClick={() => router.post(`/inbox/${n.id}/read`)}
                    className="shrink-0 rounded-lg bg-[#5b4ee4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
