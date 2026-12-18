import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import Modal from '../../Components/UI/Modal';
import { Avatar } from '../../Components/UI/Avatar';
import {
  IconCheckCircle,
  IconEdit,
  IconFolder,
  IconGrid,
  IconKey,
  IconLayers,
  IconList,
  IconPlus,
  IconSearch,
  IconSettings,
  IconTrash,
  IconUsers,
} from '../../Components/Icons';

const STATUS_META = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  on_hold: {
    label: 'On Hold',
    dot: 'bg-amber-500',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  },
  archived: {
    label: 'Archived',
    dot: 'bg-slate-400',
    badge: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export default function Index({ workspaces = [] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('cards');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState(null);

  const createForm = useForm({
    name: '',
    description: '',
    status: 'active',
  });

  const editForm = useForm({
    name: '',
    description: '',
    status: 'active',
  });

  const counts = useMemo(() => {
    return {
      total: workspaces.length,
      active: workspaces.filter((w) => (w.status || 'active') === 'active').length,
      on_hold: workspaces.filter((w) => w.status === 'on_hold').length,
      archived: workspaces.filter((w) => w.status === 'archived').length,
    };
  }, [workspaces]);

  const filteredWorkspaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspaces.filter((w) => {
      const wsStatus = w.status || 'active';
      if (statusFilter !== 'all' && wsStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        (w.slug || '').toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q)
      );
    });
  }, [workspaces, search, statusFilter]);

  const openEditModal = (ws) => {
    setEditingWorkspace(ws);
    editForm.setData({
      name: ws.name || '',
      description: ws.description || '',
      status: ws.status || 'active',
    });
  };

  const handleCreate = (e) => {
    e.preventDefault();
    createForm.post('/workspaces', {
      onSuccess: () => {
        createForm.reset();
        setCreateOpen(false);
      },
    });
  };

  const handleUpdate = (e) => {
    e.preventDefault();
    if (!editingWorkspace) return;
    editForm.put(`/workspaces/${editingWorkspace.id}`, {
      onSuccess: () => {
        setEditingWorkspace(null);
      },
    });
  };

  const handleQuickStatusChange = (ws, nextStatus) => {
    router.put(
      `/workspaces/${ws.id}`,
      {
        name: ws.name,
        description: ws.description || '',
        status: nextStatus,
      },
      { preserveScroll: true }
    );
  };

  const handleDelete = (ws) => {
    if (confirm(`Delete workspace "${ws.name}" and all of its projects, lists, and tasks? This cannot be undone.`)) {
      router.delete(`/workspaces/${ws.id}`);
    }
  };

  return (
    <AuthenticatedLayout>
      <Head title="Workspaces" />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] via-[#5b4ee4] to-[#0ea5e9] text-white shadow-xs">
              <IconLayers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Workspace Management
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Monitor workspace status, track delivery velocity, switch environments, and configure governance.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#5b4ee4] shadow-2xs dark:bg-slate-800 dark:text-indigo-300'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <IconGrid className="h-3.5 w-3.5" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-white text-[#5b4ee4] shadow-2xs dark:bg-slate-800 dark:text-indigo-300'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <IconList className="h-3.5 w-3.5" /> Table
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3]"
            >
              <IconPlus className="h-3.5 w-3.5" /> New Workspace
            </button>
          </div>
        </div>

        {/* Status Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { key: 'all', label: 'Total Workspaces', count: counts.total, dot: 'bg-indigo-500' },
            { key: 'active', label: 'Active', count: counts.active, dot: 'bg-emerald-500' },
            { key: 'on_hold', label: 'On Hold', count: counts.on_hold, dot: 'bg-amber-500' },
            { key: 'archived', label: 'Archived', count: counts.archived, dot: 'bg-slate-400' },
          ].map((stat) => (
            <button
              key={stat.key}
              type="button"
              onClick={() => setStatusFilter(stat.key)}
              className={`rounded-2xl border p-4 text-left shadow-2xs transition ${
                statusFilter === stat.key
                  ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-500/50 dark:bg-indigo-500/10'
                  : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#111625]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${stat.dot}`} />
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{stat.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{stat.count}</p>
            </button>
          ))}
        </div>

        {/* Search + Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="relative w-full sm:max-w-xs">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter workspaces by name or slug..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-white/[0.03] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'active', 'on_hold', 'archived'].map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === key
                    ? 'bg-[#5b4ee4] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300'
                }`}
              >
                {key === 'all' ? 'All Statuses' : STATUS_META[key].label}
              </button>
            ))}
          </div>
        </div>

        {/* Workspace Listing */}
        {filteredWorkspaces.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-[#111625]">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No workspaces match your filter</p>
            <p className="mt-1 text-xs text-slate-400">Try clearing the filter or create a new workspace.</p>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredWorkspaces.map((ws) => {
              const statusKey = ws.status || 'active';
              const statusMeta = STATUS_META[statusKey] || STATUS_META.active;

              return (
                <div
                  key={ws.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition dark:bg-[#111625] ${
                    ws.is_current
                      ? 'border-indigo-400/90 ring-1 ring-indigo-500/20 dark:border-indigo-500/50'
                      : 'border-slate-200/80 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] via-[#5b4ee4] to-[#0ea5e9] text-sm font-black text-white shadow-xs">
                          {(ws.name || 'WS').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">{ws.name}</h2>
                            {ws.is_current && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300">
                                <IconCheckCircle className="h-3 w-3" /> Current
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-slate-400">
                            /{ws.slug} • Role: <strong className="text-slate-600 dark:text-slate-300">{ws.role_name}</strong>
                          </p>
                        </div>
                      </div>

                      {ws.can_edit ? (
                        <select
                          aria-label={`Status for ${ws.name}`}
                          value={statusKey}
                          onChange={(e) => handleQuickStatusChange(ws, e.target.value)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold focus:outline-hidden ${statusMeta.badge}`}
                        >
                          <option value="active">Active</option>
                          <option value="on_hold">On Hold</option>
                          <option value="archived">Archived</option>
                        </select>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                          {statusMeta.label}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 line-clamp-2 min-h-[34px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {ws.description || 'No description added for this workspace yet.'}
                    </p>

                    {/* Metrics */}
                    <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-slate-50/90 p-3 text-center dark:bg-white/[0.03]">
                      <div>
                        <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <IconFolder className="h-3 w-3" /> Projects
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{ws.projects_count}</p>
                      </div>
                      <div>
                        <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <IconUsers className="h-3 w-3" /> Members
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{ws.members_count}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Tasks</p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{ws.tasks_count}</p>
                      </div>
                      <div>
                        <p className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <IconKey className="h-3 w-3" /> Logins
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{ws.credentials_count ?? 0}</p>
                      </div>
                    </div>

                    {/* Completion Bar */}
                    <div className="mt-4">
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          Delivery Progress ({ws.completed_tasks_count}/{ws.tasks_count} done)
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{ws.completion_rate}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#5b4ee4] to-[#0ea5e9] transition-all"
                          style={{ width: `${ws.completion_rate}%` }}
                        />
                      </div>
                      {ws.overdue_tasks_count > 0 && (
                        <p className="mt-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          {ws.overdue_tasks_count} overdue task{ws.overdue_tasks_count === 1 ? '' : 's'} require attention
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      {ws.owner && <Avatar user={ws.owner} size="sm" />}
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Owner: <strong className="text-slate-700 dark:text-slate-200">{ws.owner?.name || 'Owner'}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {ws.can_view_credentials && (
                        <Link
                          href={`/workspaces/${ws.id}/credentials`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-[#5b4ee4] dark:border-slate-700 dark:text-slate-300"
                          title="Workspace Credentials & Notes"
                        >
                          <IconKey className="h-3 w-3" /> Credentials
                        </Link>
                      )}
                      {!ws.is_current ? (
                        <button
                          type="button"
                          onClick={() => router.post(`/workspaces/${ws.id}/switch`)}
                          className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#5b4ee4] transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
                        >
                          Switch
                        </button>
                      ) : (
                        <Link
                          href="/settings/workspace"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          <IconSettings className="h-3 w-3" /> Settings
                        </Link>
                      )}

                      {ws.can_edit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(ws)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          <IconEdit className="h-3 w-3" /> Edit
                        </button>
                      )}

                      {ws.can_delete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(ws)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400"
                          title="Delete workspace"
                        >
                          <IconTrash className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                  <th className="px-5 py-3">Workspace</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Your Role</th>
                  <th className="px-4 py-3">Projects / Team</th>
                  <th className="px-4 py-3">Completion</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                {filteredWorkspaces.map((ws) => {
                  const statusKey = ws.status || 'active';
                  const statusMeta = STATUS_META[statusKey] || STATUS_META.active;
                  return (
                    <tr key={ws.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7b68ee] to-[#0ea5e9] text-[11px] font-black text-white">
                            {(ws.name || 'WS').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-white">{ws.name}</span>
                              {ws.is_current && (
                                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300">
                                  Current
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">/{ws.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">{ws.role_name}</td>
                      <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                        {ws.projects_count} projects • {ws.members_count} members
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className="h-full rounded-full bg-[#5b4ee4]" style={{ width: `${ws.completion_rate}%` }} />
                          </div>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">{ws.completion_rate}%</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {ws.can_view_credentials && (
                            <Link
                              href={`/workspaces/${ws.id}/credentials`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                            >
                              <IconKey className="h-3 w-3" /> Credentials ({ws.credentials_count ?? 0})
                            </Link>
                          )}
                          {!ws.is_current && (
                            <button
                              type="button"
                              onClick={() => router.post(`/workspaces/${ws.id}/switch`)}
                              className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300"
                            >
                              Switch
                            </button>
                          )}
                          {ws.can_edit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(ws)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                            >
                              Edit
                            </button>
                          )}
                          {ws.can_delete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(ws)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:border-rose-500/30 dark:text-rose-400"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Create Workspace Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Workspace"
        subtitle="Set up a dedicated workspace with its own teams, projects, statuses, and permissions."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Workspace Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={createForm.data.name}
              onChange={(e) => createForm.setData('name', e.target.value)}
              placeholder="e.g. CyberWrath Security Audit"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
            {createForm.errors.name && <p className="mt-1 text-xs text-rose-500">{createForm.errors.name}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Operational Status</label>
            <select
              value={createForm.data.status}
              onChange={(e) => createForm.setData('status', e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
            <textarea
              rows={3}
              value={createForm.data.description}
              onChange={(e) => createForm.setData('description', e.target.value)}
              placeholder="What projects or teams belong in this workspace?"
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createForm.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              {createForm.processing ? 'Creating...' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Workspace Modal */}
      <Modal
        isOpen={Boolean(editingWorkspace)}
        onClose={() => setEditingWorkspace(null)}
        title={`Edit ${editingWorkspace?.name || 'Workspace'}`}
        subtitle="Update workspace identity and operational lifecycle status."
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Workspace Name *</label>
            <input
              type="text"
              required
              value={editForm.data.name}
              onChange={(e) => editForm.setData('name', e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
            {editForm.errors.name && <p className="mt-1 text-xs text-rose-500">{editForm.errors.name}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Workspace Status</label>
            <select
              value={editForm.data.status}
              onChange={(e) => editForm.setData('status', e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Description</label>
            <textarea
              rows={3}
              value={editForm.data.description}
              onChange={(e) => editForm.setData('description', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingWorkspace(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editForm.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              {editForm.processing ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
