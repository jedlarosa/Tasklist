import { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import { Avatar } from '../../Components/UI/Avatar';
import { IconCopy, IconSettings, IconShield } from '../../Components/Icons';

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
  const canViewCredentials = permissions.includes('view_workspace_credentials');
  const canManageMembers = permissions.includes('manage_workspace_members');
  const canManageSettings = permissions.includes('manage_workspace_settings');
  const isOwner = workspaceDetails.owner_id === auth?.user?.id;

  const [tab, setTab] = useState('members');
  const [transferUserId, setTransferUserId] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [editingStatusId, setEditingStatusId] = useState(null);
  const [editingStatusName, setEditingStatusName] = useState('');
  const [editingStatusColor, setEditingStatusColor] = useState('#5b4ee4');
  const [editingStatusCompleted, setEditingStatusCompleted] = useState(false);

  const wsForm = useForm({
    name: workspaceDetails.name || '',
    description: workspaceDetails.description || '',
    status: workspaceDetails.status || 'active',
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
    color: '#5b4ee4',
    is_completed: false,
  });

  const toggleRolePermission = (perm) => {
    const exists = roleForm.data.permissions.includes(perm);
    roleForm.setData(
      'permissions',
      exists ? roleForm.data.permissions.filter((p) => p !== perm) : [...roleForm.data.permissions, perm]
    );
  };

  const copyInviteLink = (inv) => {
    const url = `${window.location.origin}/invitations/${inv.token}/accept`;
    navigator.clipboard?.writeText(url);
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <AuthenticatedLayout>
      <Head title="Workspace Settings" />
      <main className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
              <IconSettings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Workspace Settings</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{workspaceDetails.name}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {canViewCredentials && (
              <Link
                href={`/workspaces/${workspaceDetails.id}/credentials`}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Credentials Vault
              </Link>
            )}
            <Link
              href="/workspaces"
              className="mr-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              All Workspaces
            </Link>
            {[
              { id: 'members', label: `People (${members.length})` },
              { id: 'roles', label: 'Roles & Permissions' },
              { id: 'statuses', label: 'Task Statuses' },
              { id: 'general', label: 'General' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-[#5b4ee4] text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'general' && (
          <div className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                wsForm.put(`/workspaces/${workspaceDetails.id}`);
              }}
              className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
            >
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Workspace Details</h2>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Name</label>
                <input
                  type="text"
                  value={wsForm.data.name}
                  onChange={(e) => wsForm.setData('name', e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Workspace Status</label>
                <select
                  value={wsForm.data.status}
                  onChange={(e) => wsForm.setData('status', e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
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
                  value={wsForm.data.description}
                  onChange={(e) => wsForm.setData('description', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700 dark:text-white"
                />
              </div>
              {canManageSettings && (
                <button
                  type="submit"
                  disabled={wsForm.processing}
                  className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
                >
                  Save Changes
                </button>
              )}
            </form>

            {isOwner && (
              <div className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50/40 p-6 dark:border-rose-500/20 dark:bg-rose-500/5">
                <h2 className="text-sm font-bold text-rose-700 dark:text-rose-400">Ownership &amp; Danger Zone</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={transferUserId}
                    onChange={(e) => setTransferUserId(e.target.value)}
                    className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">Select member to transfer ownership...</option>
                    {members
                      .filter((m) => m.user_id !== workspaceDetails.owner_id)
                      .map((m) => (
                        <option key={m.user_id} value={m.user_id}>{m.user?.name}</option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!transferUserId}
                    onClick={() => router.post(`/workspaces/${workspaceDetails.id}/transfer`, { user_id: Number(transferUserId) })}
                    className="h-9 rounded-xl border border-amber-500 px-3 text-xs font-semibold text-amber-600 hover:bg-amber-50 disabled:opacity-40 dark:text-amber-400"
                  >
                    Transfer Ownership
                  </button>
                  <button
                    type="button"
                    onClick={() => confirm('Delete this workspace and all its projects?') && router.delete(`/workspaces/${workspaceDetails.id}`)}
                    className="ml-auto h-9 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Delete Workspace
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'members' && (
          <div className="space-y-5">
            {canManageMembers && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  inviteForm.post(`/workspaces/${workspaceDetails.id}/invite`, { onSuccess: () => inviteForm.reset() });
                }}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
              >
                <div className="min-w-[240px] flex-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Invite Teammate by Email</label>
                  <input
                    type="email"
                    required
                    value={inviteForm.data.email}
                    onChange={(e) => inviteForm.setData('email', e.target.value)}
                    placeholder="teammate@cyberwrath.tech"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
                  />
                  {inviteForm.errors.email && (
                    <p className="mt-1 text-xs text-rose-500">{inviteForm.errors.email}</p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Role</label>
                  <select
                    value={inviteForm.data.role_name}
                    onChange={(e) => inviteForm.setData('role_name', e.target.value)}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {roles.filter((r) => r.name !== 'Owner').map((r) => (
                      <option key={r.id} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={inviteForm.processing}
                  className="h-10 rounded-xl bg-[#5b4ee4] px-4 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
                >
                  {inviteForm.processing ? 'Sending...' : 'Send Invite'}
                </button>
              </form>
            )}

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
              <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Workspace Members</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Avatar user={m.user} size="md" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{m.user?.name}</p>
                        <p className="text-xs text-slate-400">{m.user?.email}</p>
                      </div>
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
                          className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          {roles.filter((r) => r.name !== 'Owner').map((r) => (
                            <option key={r.id} value={r.name}>{r.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
                          {m.role_name}
                        </span>
                      )}
                      {canManageMembers && m.role_name !== 'Owner' && (
                        <button
                          type="button"
                          onClick={() => router.delete(`/workspaces/${workspaceDetails.id}/members/${m.user_id}`)}
                          className="text-xs font-semibold text-rose-500 hover:underline"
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
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
                <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Pending Invitations</h3>
                <div className="space-y-2 text-xs">
                  {invitations.map((inv) => (
                    <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-white">{inv.email}</span>
                        <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {inv.role_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyInviteLink(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          <IconCopy className="h-3 w-3" />
                          {copiedId === inv.id ? 'Copied!' : 'Copy Invite Link'}
                        </button>
                        {canManageMembers && (
                          <>
                            <button
                              type="button"
                              onClick={() => router.post(`/workspaces/${workspaceDetails.id}/invitations/${inv.id}/resend`)}
                              className="rounded-lg border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-[#5b4ee4] hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                            >
                              Resend
                            </button>
                            <button
                              type="button"
                              onClick={() => router.delete(`/workspaces/${workspaceDetails.id}/invitations/${inv.id}`)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-50 dark:border-rose-500/30"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'roles' && (
          <div className="space-y-5">
            {canManageSettings && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  roleForm.post(`/workspaces/${workspaceDetails.id}/roles`, { onSuccess: () => roleForm.reset() });
                }}
                className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
              >
                <div className="flex items-center gap-2">
                  <IconShield className="h-4 w-4 text-[#5b4ee4]" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Create / Update Custom Role</h2>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Role Name</label>
                  <input
                    type="text"
                    required
                    value={roleForm.data.name}
                    onChange={(e) => roleForm.setData('name', e.target.value)}
                    placeholder="e.g. QA Lead"
                    className="h-10 w-full max-w-sm rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {allPermissions.map((perm) => (
                    <label key={perm} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={roleForm.data.permissions.includes(perm)}
                        onChange={() => toggleRolePermission(perm)}
                        className="h-4 w-4 rounded border-slate-300 text-[#5b4ee4]"
                      />
                      <span>{perm}</span>
                    </label>
                  ))}
                </div>
                <button type="submit" className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white">
                  Save Role
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {roles.map((r) => (
                <div key={r.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{r.name}</h3>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-slate-400">{r.permissions.length} permissions</span>
                      {canManageSettings && !r.is_default && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              roleForm.setData({
                                name: r.name,
                                permissions: r.permissions || [],
                              })
                            }
                            className="text-xs font-semibold text-[#5b4ee4] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              confirm(`Delete role "${r.name}"? Assigned members will be moved to Member.`) &&
                              router.delete(`/workspaces/${workspaceDetails.id}/roles/${r.id}`)
                            }
                            className="text-xs font-semibold text-rose-500 hover:underline"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {r.permissions.slice(0, 8).map((p) => (
                      <span key={p} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {p}
                      </span>
                    ))}
                    {r.permissions.length > 8 && (
                      <span className="text-[11px] text-slate-400">+{r.permissions.length - 8} more</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'statuses' && (
          <div className="space-y-5">
            {canManageSettings && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  statusForm.post(`/workspaces/${workspaceDetails.id}/statuses`, { onSuccess: () => statusForm.reset() });
                }}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#111625]"
              >
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Status Name</label>
                  <input
                    type="text"
                    required
                    value={statusForm.data.name}
                    onChange={(e) => statusForm.setData('name', e.target.value)}
                    placeholder="e.g. QA Review"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">Color</label>
                  <input
                    type="color"
                    value={statusForm.data.color}
                    onChange={(e) => statusForm.setData('color', e.target.value)}
                    className="h-10 w-16 rounded-xl border border-slate-300 p-1 dark:border-slate-700"
                  />
                </div>
                <label className="flex h-10 items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={statusForm.data.is_completed}
                    onChange={(e) => statusForm.setData('is_completed', e.target.checked)}
                  />
                  Marks Completed
                </label>
                <button type="submit" className="h-10 rounded-xl bg-[#5b4ee4] px-4 text-xs font-semibold text-white">
                  Add Status
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111625]">
              {statuses.map((s) => (
                <div key={s.id} className="py-2.5 text-sm">
                  {editingStatusId === s.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        router.put(
                          `/workspaces/${workspaceDetails.id}/statuses/${s.id}`,
                          {
                            name: editingStatusName,
                            color: editingStatusColor,
                            is_completed: editingStatusCompleted,
                          },
                          { onSuccess: () => setEditingStatusId(null) }
                        );
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        required
                        value={editingStatusName}
                        onChange={(e) => setEditingStatusName(e.target.value)}
                        className="h-8 flex-1 rounded-lg border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700 dark:text-white"
                      />
                      <input
                        type="color"
                        value={editingStatusColor}
                        onChange={(e) => setEditingStatusColor(e.target.value)}
                        className="h-8 w-12 rounded-lg border border-slate-300 p-0.5 dark:border-slate-700"
                      />
                      <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={editingStatusCompleted}
                          onChange={(e) => setEditingStatusCompleted(e.target.checked)}
                        />
                        Completed
                      </label>
                      <button type="submit" className="rounded-lg bg-[#5b4ee4] px-3 py-1 text-xs font-semibold text-white">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingStatusId(null)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: s.color }} />
                        <span className="font-semibold text-slate-900 dark:text-white">{s.name}</span>
                        {s.is_completed && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Completed
                          </span>
                        )}
                      </div>
                      {canManageSettings && (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStatusId(s.id);
                              setEditingStatusName(s.name);
                              setEditingStatusColor(s.color || '#5b4ee4');
                              setEditingStatusCompleted(Boolean(s.is_completed));
                            }}
                            className="text-xs font-semibold text-[#5b4ee4] hover:underline"
                          >
                            Edit
                          </button>
                          {!s.is_default && (
                            <button
                              type="button"
                              onClick={() =>
                                confirm(`Delete status "${s.name}"? Tasks using it will move to the default status.`) &&
                                router.delete(`/workspaces/${workspaceDetails.id}/statuses/${s.id}`)
                              }
                              className="text-xs font-semibold text-rose-500 hover:underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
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
