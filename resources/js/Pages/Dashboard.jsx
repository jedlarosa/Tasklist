import { Head, Link, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '../Layouts/AuthenticatedLayout';
import FlashMessage from '../Components/FlashMessage';
import ApexChart from '../Components/ApexChart';

export default function Dashboard({
  stats = {},
  tasksByStatus = [],
  tasksByPriority = {},
  upcomingDeadlines = [],
  recentlyUpdated = [],
  myAssignedTasks = [],
  projects = [],
  recentActivity = [],
}) {
  const { auth, workspace } = usePage().props;

  const statCards = [
    { label: 'Total Tasks', value: stats.total ?? 0, bar: 'bg-brand-500', accent: 'text-gray-900 dark:text-white' },
    { label: 'Completed', value: stats.completed ?? 0, bar: 'bg-emerald-500', accent: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'In Progress', value: stats.in_progress ?? 0, bar: 'bg-sky-500', accent: 'text-sky-600 dark:text-sky-400' },
    { label: 'Overdue', value: stats.overdue ?? 0, bar: 'bg-red-500', accent: 'text-red-500' },
    { label: 'Due Today', value: stats.due_today ?? 0, bar: 'bg-amber-500', accent: 'text-amber-500' },
    { label: 'Upcoming', value: stats.upcoming ?? 0, bar: 'bg-indigo-500', accent: 'text-indigo-500' },
    { label: 'Completion Rate', value: `${stats.completion_rate ?? 0}%`, bar: 'bg-brand-500', accent: 'text-brand-500' },
  ];

  const statusChartOptions = {
    chart: { type: 'donut', fontFamily: 'Outfit, sans-serif', toolbar: { show: false } },
    labels: tasksByStatus.map((s) => s.name),
    colors: tasksByStatus.map((s) => s.color || '#465fff'),
    legend: { position: 'bottom', labels: { colors: '#98a2b3' } },
    dataLabels: { enabled: false },
    stroke: { width: 0 },
  };

  return (
    <AuthenticatedLayout>
      <Head title="Dashboard" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
        <FlashMessage />

        {/* CyberWrath Executive Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-r from-[#0b0f19] via-[#111827] to-[#161950] p-6 text-white shadow-sm dark:border-gray-800">
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                CyberWrath Delivery Command
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight">
                Welcome back, {auth?.user?.name}
              </h1>
              <p className="mt-1 text-sm text-gray-300">
                Active Workspace: <span className="font-semibold text-white">{workspace?.current?.name}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/tasks"
                className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                All Tasks
              </Link>
              <Link
                href="/calendar"
                className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                Calendar
              </Link>
              <Link
                href="/projects"
                className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-brand-500/30 transition hover:bg-brand-600"
              >
                Open Projects
              </Link>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-7">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <span className={`absolute left-0 right-0 top-0 h-1 ${card.bar}`} />
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{card.label}</p>
              <p className={`mt-2 text-2xl font-bold ${card.accent}`}>{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* My Assigned Tasks */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 lg:col-span-2 dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">My Assigned Tasks</h2>
              <Link href="/my-tasks" className="text-xs font-semibold text-brand-500 hover:underline">
                View All →
              </Link>
            </div>
            {myAssignedTasks.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500">No open tasks assigned to you.</p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {myAssignedTasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-3 text-sm">
                    <div className="min-w-0">
                      <Link href={`/projects/${t.project_id}`} className="font-medium text-gray-900 hover:text-brand-500 dark:text-white">
                        {t.title}
                      </Link>
                      <p className="text-xs text-gray-400">
                        {t.project?.name} • {t.list?.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                        style={{ backgroundColor: t.status?.color || '#64748b' }}
                      >
                        {t.status?.name}
                      </span>
                      <span className="text-xs text-gray-400">{t.due_date || 'No due'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tasks by Status Chart + Priority */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <h2 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Tasks by Status</h2>
              {tasksByStatus.length > 0 ? (
                <ApexChart
                  options={statusChartOptions}
                  series={tasksByStatus.map((s) => Number(s.count))}
                  type="donut"
                  height={220}
                />
              ) : (
                <p className="py-6 text-center text-xs text-gray-400">No tasks yet.</p>
              )}
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <h2 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Tasks by Priority</h2>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                {['urgent', 'high', 'normal', 'low'].map((p) => (
                  <div key={p} className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
                    <p className="text-xs capitalize text-gray-500">{p}</p>
                    <p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">{tasksByPriority[p] ?? 0}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Project Progress */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <h2 className="mb-4 text-base font-semibold text-gray-900 dark:text-white">Project Progress</h2>
            <div className="space-y-4">
              {projects.map((p) => (
                <div key={p.id}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <Link href={`/projects/${p.id}`} className="font-medium text-gray-800 hover:text-brand-500 dark:text-gray-200">
                      {p.name}
                    </Link>
                    <span className="text-xs font-semibold text-gray-500">{p.progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${p.progress}%`, backgroundColor: p.color || '#465fff' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Deadlines */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <h2 className="mb-4 text-base font-semibold text-gray-900 dark:text-white">Upcoming Deadlines</h2>
            <div className="space-y-3">
              {upcomingDeadlines.length === 0 ? (
                <p className="text-sm text-gray-500">No upcoming deadlines.</p>
              ) : (
                upcomingDeadlines.map((t) => (
                  <div key={t.id} className="flex items-center justify-between text-sm">
                    <Link href={`/projects/${t.project_id}`} className="truncate font-medium text-gray-800 hover:text-brand-500 dark:text-gray-200">
                      {t.title}
                    </Link>
                    <span className="ml-2 shrink-0 text-xs text-gray-500">{t.due_date}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <h2 className="mb-4 text-base font-semibold text-gray-900 dark:text-white">Recent Activity</h2>
            <div className="space-y-3">
              {recentActivity.length === 0 ? (
                <p className="text-sm text-gray-500">No recent activity.</p>
              ) : (
                recentActivity.map((act) => (
                  <div key={act.id} className="text-xs text-gray-600 dark:text-gray-400">
                    <span className="font-semibold text-gray-900 dark:text-gray-200">{act.user?.name || 'System'}</span>{' '}
                    {act.description}
                    <span className="block text-[11px] text-gray-400">{new Date(act.created_at).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
