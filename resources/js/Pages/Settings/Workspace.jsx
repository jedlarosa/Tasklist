import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';

export default function Workspace({
  workspaceDetails,
  members = [],
  invitations = [],
  roles = [],
  allPermissions = [],
  statuses = [],
}) {
  const { auth, workspace } = usePage().props;
  const permissions = workspace?.permissions || [];
  const canManageMembers = permissions.includes('manage_workspace_members');
  const canManageSettings = permissions.includes('manage_workspace_settings');
  const isOwner = workspaceDetails.owner_id === auth?.user?.id;
  const [transferUserId, setTransferUserId] = useState('');

  const [tab, setTab] = useState('general');

  const wsForm = useForm({
    name: workspaceDetails.name || '',
    description: workspaceDetails.description || '',
  });

  const inviteForm = useForm({
    email: '',
    role_name: 'Member',
  });

  const roleForm = useForm({
    name: '',
    permissions: ['view_workspace', 'view_projects', 'view_lists', 'view_tasks'],
  });

  const statusForm = useForm({
    name: '',
    color: '#465fff',
    is_completed: false,
  });

  const toggleRolePermission = (perm) => {
    const exists = roleForm.data.permissions.includes(perm);
    roleForm.setData(
      'permissions',
      exists ? roleForm.data.permissions.filter((p) => p !== perm) : [...roleForm.data.permissions, perm]
    );
  };

  return (
    <AuthenticatedLayout>
      <Head title="Workspace Settings" />
      <main className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
        <FlashMessage />

        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Workspace Settings</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{workspaceDetails.name}</p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3 dark:border-gray-800">
          {[
            { id: 'general', label: 'General' },
            { id: 'members', label: `Members (${members.length})` },
            { id: 'roles', label: 'Roles & Permissions' },
            { id: 'statuses', label: 'Task Statuses' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-brand-500 text-white'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'general' && (
          <div className="space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wsForm.put(`/workspaces/${workspaceDetails.id}`);
              }}
              className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Workspace Details</h2>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Name</label>
                <input
                  type="text"
                  value={wsForm.data.name}
                  onChange={(e) => wsForm.setData('name', e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
                <textarea
                  rows={3}
                  value={wsForm.data.description}
                  onChange={(e) => wsForm.setData('description', e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-transparent p-3 text-sm dark:border-gray-700 dark:text-white"
                />
              </div>
              {canManageSettings && (
                <button
                  type="submit"
                  disabled={wsForm.processing}
                  className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
                >
                  Save Changes
                </button>
              )}
            </form>

            {isOwner && (
              <div className="space-y-4 rounded-2xl border border-red-200 bg-red-50/40 p-6 dark:border-red-500/20 dark:bg-red-500/5">
                <h2 className="text-base font-semibold text-red-700 dark:text-red-400">Ownership & Danger Zone</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={transferUserId}
                    onChange={(e) => setTransferUserId(e.target.value)}
                    className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                  >
                    <option value="">Select member to transfer ownership...</option>
                    {members.filter((m) => m.user_id !== workspaceDetails.owner_id).map((m) => (
                      <option key={m.user_id} value={m.user_id}>{m.user?.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!transferUserId}
                    onClick={() => router.post(`/workspaces/${workspaceDetails.id}/transfer`, { user_id: Number(transferUserId) })}
                    className="h-9 rounded-lg border border-amber-500 px-3 text-xs font-semibold text-amber-600 hover:bg-amber-50 disabled:opacity-40 dark:text-amber-400"
                  >
                    Transfer Ownership
                  </button>
                  <button
                    type="button"
                    onClick={() => confirm('Delete this workspace and all its projects?') && router.delete(`/workspaces/${workspaceDetails.id}`)}
                    className="ml-auto h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Delete Workspace
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'members' && (
          <div className="space-y-6">
            {canManageMembers && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  inviteForm.post(`/workspaces/${workspaceDetails.id}/invite`, { onSuccess: () => inviteForm.reset() });
                }}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <div className="min-w-[220px] flex-1">
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Invite by Email</label>
                  <input
                    type="email"
                    required
                    value={inviteForm.data.email}
                    onChange={(e) => inviteForm.setData('email', e.target.value)}
                    placeholder="colleague@company.com"
                    className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Role</label>
                  <select
                    value={inviteForm.data.role_name}
                    onChange={(e) => inviteForm.setData('role_name', e.target.value)}
                    className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                  >
                    {roles.filter((r) => r.name !== 'Owner').map((r) => (
                      <option key={r.id} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="h-10 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600">
                  Send Invite
                </button>
              </form>
            )}

            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <h3 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Workspace Members</h3>
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{m.user?.name}</p>
                      <p className="text-xs text-gray-400">{m.user?.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canManageMembers && m.role_name !== 'Owner' ? (
                        <select
                          value={m.role_name}
                          onChange={(e) =>
                            router.put(`/workspaces/${workspaceDetails.id}/members/${m.user_id}`, {
                              role_name: e.target.value,
                            })
                          }
                          className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                        >
                          {roles.filter((r) => r.name !== 'Owner').map((r) => (
                            <option key={r.id} value={r.name}>{r.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium dark:bg-gray-800 dark:text-gray-300">
                          {m.role_name}
                        </span>
                      )}
                      {canManageMembers && m.role_name !== 'Owner' && (
                        <button
                          type="button"
                          onClick={() => router.delete(`/workspaces/${workspaceDetails.id}/members/${m.user_id}`)}
                          className="text-xs text-red-500 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {invitations.length > 0 && (
              <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
                <h3 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Pending Invitations</h3>
                <div className="space-y-2 text-xs">
                  {invitations.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-800">
                      <span>{inv.email} ({inv.role_name})</span>
                      <code className="rounded bg-gray-100 px-2 py-1 text-[11px] dark:bg-gray-800">
                        /invitations/{inv.token}/accept
                      </code>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'roles' && (
          <div className="space-y-6">
            {canManageSettings && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  roleForm.post(`/workspaces/${workspaceDetails.id}/roles`, { onSuccess: () => roleForm.reset() });
                }}
                className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">Create / Update Custom Role</h2>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Role Name</label>
                  <input
                    type="text"
                    required
                    value={roleForm.data.name}
                    onChange={(e) => roleForm.setData('name', e.target.value)}
                    placeholder="e.g. QA Lead"
                    className="h-10 w-full max-w-sm rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {allPermissions.map((perm) => (
                    <label key={perm} className="flex cursor-pointer items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="checkbox"
                        checked={roleForm.data.permissions.includes(perm)}
                        onChange={() => toggleRolePermission(perm)}
                        className="h-4 w-4 rounded border-gray-300 text-brand-500"
                      />
                      <span>{perm}</span>
                    </label>
                  ))}
                </div>
                <button type="submit" className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
                  Save Role
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {roles.map((r) => (
                <div key={r.id} className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-semibold text-gray-900 dark:text-white">{r.name}</h3>
                    <span className="text-xs text-gray-400">{r.permissions.length} permissions</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {r.permissions.slice(0, 8).map((p) => (
                      <span key={p} className="rounded bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {p}
                      </span>
                    ))}
                    {r.permissions.length > 8 && (
                      <span className="text-[11px] text-gray-400">+{r.permissions.length - 8} more</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'statuses' && (
          <div className="space-y-6">
            {canManageSettings && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  statusForm.post(`/workspaces/${workspaceDetails.id}/statuses`, { onSuccess: () => statusForm.reset() });
                }}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Status Name</label>
                  <input
                    type="text"
                    required
                    value={statusForm.data.name}
                    onChange={(e) => statusForm.setData('name', e.target.value)}
                    placeholder="e.g. QA Review"
                    className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Color</label>
                  <input
                    type="color"
                    value={statusForm.data.color}
                    onChange={(e) => statusForm.setData('color', e.target.value)}
                    className="h-10 w-16 rounded-lg border border-gray-300 p-1 dark:border-gray-700"
                  />
                </div>
                <label className="flex h-10 items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={statusForm.data.is_completed}
                    onChange={(e) => statusForm.setData('is_completed', e.target.checked)}
                  />
                  Marks Completed
                </label>
                <button type="submit" className="h-10 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white">
                  Add Status
                </button>
              </form>
            )}

            <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white p-4 dark:divide-gray-800 dark:border-gray-800 dark:bg-white/[0.03]">
              {statuses.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="font-medium text-gray-900 dark:text-white">{s.name}</span>
                    {s.is_completed && <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-700">Completed</span>}
                  </div>
                  {canManageSettings && !s.is_default && (
                    <button
                      type="button"
                      onClick={() => router.delete(`/workspaces/${workspaceDetails.id}/statuses/${s.id}`)}
                      className="text-xs text-red-500 hover:underline"
                    >
                      Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </AuthenticatedLayout>
  );
}
