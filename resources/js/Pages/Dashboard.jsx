import { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '../Layouts/AuthenticatedLayout';
import FlashMessage from '../Components/FlashMessage';
import ApexChart from '../Components/ApexChart';
import { Avatar } from '../Components/UI/Avatar';
import PriorityFlag from '../Components/UI/PriorityFlag';
import StatusPill from '../Components/UI/StatusPill';
import TaskCreateModal from '../Components/Tasks/TaskCreateModal';
import TaskDetailDrawer from '../Components/Tasks/TaskDetailDrawer';
import { IconCalendar, IconFolder, IconPlus } from '../Components/Icons';

export default function Dashboard({
  stats = {},
  tasksByStatus = [],
  tasksByPriority = {},
  upcomingDeadlines = [],
  recentlyUpdated = [],
  myAssignedTasks = [],
  projects = [],
  workspaceMembers = [],
  tags = [],
  recentActivity = [],
  recentNotifications = [],
  unreadNotificationsCount = 0,
}) {
  const { auth, workspace } = usePage().props;
  const statuses = workspace?.current?.statuses || [];

  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const statCards = [
    { label: 'Total Tasks', value: stats.total ?? 0, dot: 'bg-slate-400', accent: 'text-slate-900 dark:text-white' },
    { label: 'Completed', value: stats.completed ?? 0, dot: 'bg-emerald-500', accent: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'In Progress', value: stats.in_progress ?? 0, dot: 'bg-[#5b4ee4]', accent: 'text-[#5b4ee4] dark:text-indigo-400' },
    { label: 'Overdue', value: stats.overdue ?? 0, dot: 'bg-rose-500', accent: 'text-rose-600 dark:text-rose-400' },
    { label: 'Due Today', value: stats.due_today ?? 0, dot: 'bg-amber-500', accent: 'text-amber-600 dark:text-amber-400' },
    { label: 'Upcoming', value: stats.upcoming ?? 0, dot: 'bg-sky-500', accent: 'text-sky-600 dark:text-sky-400' },
    { label: 'Completion', value: `${stats.completion_rate ?? 0}%`, dot: 'bg-emerald-500', accent: 'text-slate-900 dark:text-white' },
  ];

  const statusChartOptions = {
    chart: { type: 'donut', height: 210, fontFamily: 'Outfit, sans-serif', toolbar: { show: false } },
    series: tasksByStatus.map((s) => Number(s.count)),
    labels: tasksByStatus.map((s) => s.name),
    colors: tasksByStatus.map((s) => s.color || '#5b4ee4'),
    legend: { position: 'bottom', labels: { colors: '#94a3b8' }, fontSize: '11px' },
    dataLabels: { enabled: false },
    stroke: { width: 0 },
  };

  return (
    <AuthenticatedLayout>
      <Head title="Home" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        {/* ClickUp Home Header */}
        <div className="relative overflow-hidden flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-indigo-50/40 px-6 py-5 shadow-2xs dark:border-slate-800 dark:from-[#111625] dark:via-[#111625] dark:to-indigo-950/20">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/workspaces"
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5b4ee4] transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                {workspace?.current?.name || 'Workspace'}
              </Link>
              <Link
                href="/workspaces"
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                  workspace?.current?.status === 'on_hold'
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                    : workspace?.current?.status === 'archived'
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    workspace?.current?.status === 'on_hold'
                      ? 'bg-amber-500'
                      : workspace?.current?.status === 'archived'
                        ? 'bg-slate-400'
                        : 'bg-emerald-500'
                  }`}
                />
                {(workspace?.current?.status || 'active').replace('_', ' ')}
              </Link>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {workspaceMembers.length} team member{workspaceMembers.length === 1 ? '' : 's'}
              </span>
            </div>
            <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Good day, {auth?.user?.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/workspaces"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.03] dark:text-slate-200"
            >
              Workspaces
            </Link>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.03] dark:text-slate-200"
            >
              <IconCalendar className="h-3.5 w-3.5 text-slate-400" /> Calendar
            </Link>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.03] dark:text-slate-200"
            >
              <IconFolder className="h-3.5 w-3.5 text-slate-400" /> Projects
            </Link>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={projects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3] disabled:opacity-50"
            >
              <IconPlus className="h-3.5 w-3.5" /> New Task
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-200 dark:border-slate-800 dark:bg-[#111625] dark:hover:border-indigo-500/40"
            >
              <div className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${card.dot}`} />
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{card.label}</p>
              </div>
              <p className={`mt-2 text-2xl font-bold tracking-tight ${card.accent}`}>{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* My Work Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs lg:col-span-7 dark:border-slate-800 dark:bg-[#111625]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Work</h2>
              <Link href="/my-tasks" className="text-xs font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                Open My Tasks →
              </Link>
            </div>
            {myAssignedTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400 dark:border-slate-800">
                No open tasks assigned to you right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {myAssignedTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTaskId(t.id)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">{t.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {t.project?.name} {t.list ? `• ${t.list.name}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <PriorityFlag priority={t.priority} compact showLabel={false} />
                      <StatusPill status={t.status} size="xs" />
                      <span className="w-20 text-right text-[11px] text-slate-400">{t.due_date || 'No due'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Status Chart + Team Workload */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Tasks by Status</h2>
                <div className="flex gap-2 text-[11px] text-slate-400">
                  {['urgent', 'high'].map((p) => (
                    <span key={p} className="capitalize">
                      {p}: <strong className="text-slate-700 dark:text-slate-200">{tasksByPriority[p] ?? 0}</strong>
                    </span>
                  ))}
                </div>
              </div>
              {tasksByStatus.length > 0 ? (
                <ApexChart options={statusChartOptions} />
              ) : (
                <p className="py-8 text-center text-xs text-slate-400">Create tasks to view status distribution.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Team Workload</h2>
                <Link href="/settings/workspace" className="text-xs font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                  Manage Team
                </Link>
              </div>
              <div className="space-y-2.5">
                {workspaceMembers.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <Avatar user={m} size="sm" />
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{m.name}</p>
                        <p className="text-[10px] text-slate-400">{m.role_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {m.open_tasks ?? 0} open
                      </span>
                      {(m.overdue_tasks ?? 0) > 0 && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                          {m.overdue_tasks} late
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 4-Column Row */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {/* Project Progress */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Projects</h2>
              <Link href="/projects" className="text-xs font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                All Projects
              </Link>
            </div>
            <div className="space-y-3.5">
              {projects.map((p) => (
                <div key={p.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <Link href={`/projects/${p.id}`} className="flex items-center gap-2 font-semibold text-slate-800 hover:text-[#5b4ee4] dark:text-slate-200">
                      <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: p.color || '#5b4ee4' }} />
                      {p.name}
                    </Link>
                    <span className="font-semibold text-slate-500">
                      {p.completed_tasks}/{p.tasks_count ?? p.total_tasks} ({p.progress}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${p.progress}%`, backgroundColor: p.color || '#5b4ee4' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Deadlines */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">Upcoming Deadlines</h2>
            <div className="space-y-2.5">
              {upcomingDeadlines.length === 0 ? (
                <p className="text-xs text-slate-400">No upcoming deadlines.</p>
              ) : (
                upcomingDeadlines.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTaskId(t.id)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{t.title}</span>
                    <span className="ml-2 shrink-0 text-[11px] font-medium text-slate-400">{t.due_date}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Notifications */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Notifications</h2>
                {unreadNotificationsCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadNotificationsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => router.post('/inbox/read-all', {}, { preserveScroll: true })}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                  >
                    Mark all read
                  </button>
                )}
                <Link href="/inbox" className="text-xs font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-400">
                  Inbox
                </Link>
              </div>
            </div>
            <div className="space-y-2.5">
              {recentNotifications.length === 0 ? (
                <p className="text-xs text-slate-400">You&apos;re all caught up.</p>
              ) : (
                recentNotifications.slice(0, 7).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (!n.read_at) {
                        router.post(`/inbox/${n.id}/read`, {}, { preserveScroll: true });
                      }
                      if (n.data?.task_id) {
                        setSelectedTaskId(n.data.task_id);
                      } else {
                        router.visit('/inbox');
                      }
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
                      !n.read_at ? 'bg-indigo-50/50 dark:bg-indigo-500/10' : ''
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        !n.read_at ? 'bg-[#5b4ee4]' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-medium text-slate-800 dark:text-slate-200">
                        {n.data?.message || n.data?.task_title || 'Task notification'}
                      </p>
                      <span className="block text-[10px] text-slate-400">
                        {new Date(n.created_at).toLocaleString()}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">Recent Activity</h2>
            <div className="space-y-2.5">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-400">No recent activity.</p>
              ) : (
                recentActivity.slice(0, 7).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    disabled={!act.task_id}
                    onClick={() => act.task_id && setSelectedTaskId(act.task_id)}
                    className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 transition hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-white/[0.03]"
                  >
                    <span className="font-semibold text-slate-900 dark:text-slate-200">{act.user?.name || 'System'}</span>{' '}
                    {act.description}
                    {act.project?.name && (
                      <span className="ml-1 text-[10px] font-medium text-[#5b4ee4] dark:text-indigo-400">
                        • {act.project.name}
                      </span>
                    )}
                    <span className="block text-[10px] text-slate-400">{new Date(act.created_at).toLocaleString()}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      <TaskCreateModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
        tags={tags}
        onCreated={() => router.reload()}
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        statuses={statuses}
        workspaceMembers={workspaceMembers}
        tags={tags}
        currentUser={auth?.user}
        onClose={() => setSelectedTaskId(null)}
        onTaskUpdated={() => router.reload()}
        onTaskCreated={() => router.reload()}
        onTaskDeleted={() => router.reload()}
      />
    </AuthenticatedLayout>
  );
}
