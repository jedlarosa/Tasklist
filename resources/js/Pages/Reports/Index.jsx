import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import { Avatar } from '../../Components/UI/Avatar';
import { formatShortDuration } from '../../lib/TimeTrackerContext';
import { IconFolder, IconGrid } from '../../Components/Icons';

export default function Index({
  summary = {},
  byStatus = [],
  byPriority = {},
  projectBreakdown = [],
  memberBreakdown = [],
  projects = [],
  filters = {},
  canExport = false,
}) {
  const [projectId, setProjectId] = useState(filters.project_id || '');
  const [dateFrom, setDateFrom] = useState(filters.date_from || '');
  const [dateTo, setDateTo] = useState(filters.date_to || '');

  const applyFilters = (e) => {
    e?.preventDefault();
    router.get(
      '/reports',
      {
        project_id: projectId || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      },
      { preserveState: true }
    );
  };

  const resetFilters = () => {
    setProjectId('');
    setDateFrom('');
    setDateTo('');
    router.get('/reports');
  };

  const exportParams = new URLSearchParams();
  if (projectId) exportParams.set('project_id', projectId);
  if (dateFrom) exportParams.set('date_from', dateFrom);
  if (dateTo) exportParams.set('date_to', dateTo);
  const exportUrl = `/reports/export${exportParams.toString() ? `?${exportParams.toString()}` : ''}`;

  const priorityRows = [
    { key: 'urgent', label: 'Urgent', color: 'bg-rose-500' },
    { key: 'high', label: 'High', color: 'bg-amber-500' },
    { key: 'normal', label: 'Normal', color: 'bg-[#5b4ee4]' },
    { key: 'low', label: 'Low', color: 'bg-slate-400' },
  ];

  const totalTasks = Math.max(1, summary.total_tasks || 0);

  return (
    <AuthenticatedLayout>
      <Head title="Reports & Time Analytics" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
        <FlashMessage />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
              <IconGrid className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Workspace Reports</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Delivery progress, team workload, overdue tasks, and tracked vs. estimated hours.
              </p>
            </div>
          </div>

          {canExport && (
            <a
              href={exportUrl}
              className="inline-flex items-center gap-2 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3]"
            >
              Export CSV
            </a>
          )}
        </div>

        {/* Filters */}
        <form
          onSubmit={applyFilters}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
        >
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">All Accessible Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="h-9 rounded-xl bg-[#5b4ee4] px-4 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
          >
            Apply Filters
          </button>
          {(projectId || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Reset
            </button>
          )}
        </form>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          {[
            { label: 'Total Tasks', value: summary.total_tasks ?? 0 },
            { label: 'Completed', value: summary.completed_tasks ?? 0 },
            { label: 'Overdue', value: summary.overdue_tasks ?? 0 },
            { label: 'Completion Rate', value: `${summary.completion_rate ?? 0}%` },
            {
              label: 'Tracked Time',
              value: formatShortDuration(summary.tracked_seconds || 0) || '0m',
            },
            {
              label: 'Estimated Time',
              value: formatShortDuration((summary.estimated_minutes || 0) * 60) || '0m',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{card.label}</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Status & Priority */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">Tasks by Status</h2>
            <div className="space-y-3">
              {byStatus.length === 0 ? (
                <p className="text-xs text-slate-400">No tasks in this range.</p>
              ) : (
                byStatus.map((row) => (
                  <div key={row.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{row.name}</span>
                      <span className="text-slate-500">{row.count}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round(((row.count || 0) / totalTasks) * 100)}%`,
                          backgroundColor: row.color || '#5b4ee4',
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">Tasks by Priority</h2>
            <div className="space-y-3">
              {priorityRows.map((p) => {
                const count = Number(byPriority[p.key] || 0);
                return (
                  <div key={p.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{p.label}</span>
                      <span className="text-slate-500">{count}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${p.color}`}
                        style={{ width: `${Math.round((count / totalTasks) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Project Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">Project Progress &amp; Time</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                  <th className="py-2 pr-4">Project</th>
                  <th className="px-3 py-2">Tasks</th>
                  <th className="px-3 py-2">Completed</th>
                  <th className="px-3 py-2">Estimated</th>
                  <th className="px-3 py-2">Tracked</th>
                  <th className="pl-3 py-2">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {projectBreakdown.map((proj) => (
                  <tr key={proj.id}>
                    <td className="py-2.5 pr-4">
                      <Link
                        href={`/projects/${proj.id}`}
                        className="inline-flex items-center gap-2 font-semibold text-slate-800 hover:text-[#5b4ee4] dark:text-slate-200"
                      >
                        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: proj.color || '#5b4ee4' }} />
                        {proj.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">{proj.total_tasks}</td>
                    <td className="px-3 py-2.5">{proj.completed_tasks}</td>
                    <td className="px-3 py-2.5">{formatShortDuration((proj.estimated_minutes || 0) * 60) || '—'}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#5b4ee4] dark:text-indigo-300">
                      {formatShortDuration(proj.tracked_seconds || 0) || '0m'}
                    </td>
                    <td className="pl-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${proj.progress}%`, backgroundColor: proj.color || '#5b4ee4' }}
                          />
                        </div>
                        <span>{proj.progress}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
                {projectBreakdown.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      No accessible projects found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Team Workload & Tracked Time */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">Team Workload &amp; Logged Hours</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                  <th className="py-2 pr-4">Member</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Assigned</th>
                  <th className="px-3 py-2">Completed</th>
                  <th className="px-3 py-2">Overdue</th>
                  <th className="pl-3 py-2">Tracked Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {memberBreakdown.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar user={m} size="xs" />
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{m.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{m.role_name}</td>
                    <td className="px-3 py-2.5">{m.assigned_tasks}</td>
                    <td className="px-3 py-2.5">{m.completed_tasks}</td>
                    <td className="px-3 py-2.5">
                      {m.overdue_tasks > 0 ? (
                        <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                          {m.overdue_tasks}
                        </span>
                      ) : (
                        0
                      )}
                    </td>
                    <td className="pl-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatShortDuration(m.tracked_seconds || 0) || '0m'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
