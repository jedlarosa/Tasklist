import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';

export default function Index({ notifications }) {
  const items = notifications?.data || [];

  return (
    <AuthenticatedLayout>
      <Head title="Inbox" />
      <main className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Inbox</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Task assignments, mentions, and updates.</p>
          </div>
          <button
            type="button"
            onClick={() => router.post('/inbox/read-all')}
            className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Mark all as read
          </button>
        </div>

        <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-white/[0.03]">
          {items.length === 0 ? (
            <p className="p-10 text-center text-sm text-gray-500">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`flex items-center justify-between gap-4 p-4 ${
                  n.read_at ? '' : 'bg-brand-50/50 dark:bg-brand-500/10'
                }`}
              >
                <div className="min-w-0">
                  <p className={`text-sm ${n.read_at ? 'text-gray-600 dark:text-gray-400' : 'font-semibold text-gray-900 dark:text-white'}`}>
                    {n.data?.message}
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-gray-400">
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                    {n.data?.project_id && (
                      <Link href={`/projects/${n.data.project_id}`} className="text-brand-500 hover:underline">
                        Open Project
                      </Link>
                    )}
                  </div>
                </div>
                {!n.read_at && (
                  <button
                    type="button"
                    onClick={() => router.post(`/inbox/${n.id}/read`)}
                    className="shrink-0 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600"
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
