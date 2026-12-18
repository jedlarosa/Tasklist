import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import FlashMessage from '../../Components/FlashMessage';
import Modal from '../../Components/UI/Modal';
import {
  IconCopy,
  IconEdit,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconKey,
  IconPlus,
  IconSearch,
  IconShield,
  IconTrash,
} from '../../Components/Icons';

const CATEGORY_META = {
  wordpress: {
    label: 'WordPress',
    badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  },
  server: {
    label: 'Server / SSH',
    badge: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300',
  },
  database: {
    label: 'Database',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  },
  hosting: {
    label: 'Hosting / cPanel',
    badge: 'border-indigo-200 bg-indigo-50 text-[#5b4ee4] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  domain: {
    label: 'Domain / DNS',
    badge: 'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300',
  },
  api: {
    label: 'API / Keys',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  email: {
    label: 'Email / SMTP',
    badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  },
  general: {
    label: 'General Note',
    badge: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

const ENV_META = {
  production: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  staging: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  development: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  other: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

function isHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value.trim());
}

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
  const array = new Uint32Array(18);
  window.crypto.getRandomValues(array);
  return Array.from(array, (n) => chars[n % chars.length]).join('');
}

export default function Credentials({
  workspaceDetails,
  credentials = [],
  accessibleWorkspaces = [],
  canManage = false,
  categories = ['wordpress', 'server', 'database', 'hosting', 'domain', 'api', 'email', 'general'],
  environments = ['production', 'staging', 'development', 'other'],
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [envFilter, setEnvFilter] = useState('all');
  const [revealedIds, setRevealedIds] = useState({});
  const [copiedKey, setCopiedKey] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showFormSecret, setShowFormSecret] = useState(false);

  const form = useForm({
    title: '',
    category: 'wordpress',
    environment: 'production',
    url: '',
    username: '',
    secret: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return credentials.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (envFilter !== 'all' && item.environment !== envFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.url || '').toLowerCase().includes(q) ||
        (item.username || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q)
      );
    });
  }, [credentials, search, categoryFilter, envFilter]);

  const categoryCounts = useMemo(() => {
    const map = { all: credentials.length };
    categories.forEach((c) => {
      map[c] = credentials.filter((item) => item.category === c).length;
    });
    return map;
  }, [credentials, categories]);

  const toggleReveal = (id) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyValue = (key, value) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1800);
  };

  const openCreateModal = () => {
    setEditing(null);
    setShowFormSecret(false);
    form.setData({
      title: '',
      category: 'wordpress',
      environment: 'production',
      url: '',
      username: '',
      secret: '',
      notes: '',
    });
    form.clearErrors();
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setShowFormSecret(false);
    form.setData({
      title: item.title || '',
      category: item.category || 'general',
      environment: item.environment || 'production',
      url: item.url || '',
      username: item.username || '',
      secret: item.secret || '',
      notes: item.notes || '',
    });
    form.clearErrors();
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editing) {
      form.put(`/workspaces/${workspaceDetails.id}/credentials/${editing.id}`, {
        onSuccess: () => setModalOpen(false),
      });
    } else {
      form.post(`/workspaces/${workspaceDetails.id}/credentials`, {
        onSuccess: () => {
          form.reset();
          setModalOpen(false);
        },
      });
    }
  };

  const handleDelete = (item) => {
    if (confirm(`Delete credential "${item.title}" from ${workspaceDetails.name}?`)) {
      router.delete(`/workspaces/${workspaceDetails.id}/credentials/${item.id}`, { preserveScroll: true });
    }
  };

  return (
    <AuthenticatedLayout>
      <Head title={`Credentials • ${workspaceDetails.name}`} />
      <main className="mx-auto w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <FlashMessage />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-indigo-50/40 px-6 py-5 shadow-2xs dark:border-slate-800 dark:from-[#111625] dark:via-[#111625] dark:to-indigo-950/20">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] via-[#5b4ee4] to-[#0ea5e9] text-white shadow-xs">
              <IconKey className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Credentials &amp; Access Notes
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <IconShield className="h-3 w-3" /> Encrypted at Rest
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Store WordPress logins, server SSH credentials, database access, DNS/hosting notes, and API keys for{' '}
                <strong className="text-slate-700 dark:text-slate-200">{workspaceDetails.name}</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {accessibleWorkspaces.length > 1 && (
              <select
                aria-label="Jump to workspace vault"
                value={workspaceDetails.id}
                onChange={(e) => router.get(`/workspaces/${e.target.value}/credentials`)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {accessibleWorkspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            )}

            <Link
              href="/workspaces"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-white/[0.03] dark:text-slate-200"
            >
              All Workspaces
            </Link>

            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4c3fd3]"
              >
                <IconPlus className="h-3.5 w-3.5" /> Add Credential
              </button>
            )}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#111625]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-sm">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search WordPress, SSH, IP, username, or notes..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-white/[0.03] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['all', ...environments].map((env) => (
                <button
                  key={env}
                  type="button"
                  onClick={() => setEnvFilter(env)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize transition ${
                    envFilter === env
                      ? 'bg-[#5b4ee4] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300'
                  }`}
                >
                  {env === 'all' ? 'All Envs' : env}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                categoryFilter === 'all'
                  ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
              }`}
            >
              All ({categoryCounts.all || 0})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                }`}
              >
                {(CATEGORY_META[cat] || CATEGORY_META.general).label} ({categoryCounts[cat] || 0})
              </button>
            ))}
          </div>
        </div>

        {/* Credentials Cards */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-[#111625]">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300">
              <IconKey className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {credentials.length === 0 ? 'No credentials saved for this workspace yet' : 'No matching credentials found'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {canManage
                ? 'Save WordPress admin logins, server SSH credentials, database access, or deployment notes for authorized team members.'
                : 'Try adjusting your search or filter.'}
            </p>
            {canManage && credentials.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3]"
              >
                <IconPlus className="h-3.5 w-3.5" /> Add First Credential
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => {
              const catMeta = CATEGORY_META[item.category] || CATEGORY_META.general;
              const revealed = Boolean(revealedIds[item.id]);

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-[#111625] dark:hover:border-indigo-500/40"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.badge}`}>
                            {catMeta.label}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                              ENV_META[item.environment] || ENV_META.other
                            }`}
                          >
                            {item.environment}
                          </span>
                        </div>
                        <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">{item.title}</h2>
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-[#5b4ee4] dark:border-slate-700 dark:text-slate-400"
                            title="Edit credential"
                          >
                            <IconEdit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400"
                            title="Delete credential"
                          >
                            <IconTrash className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* URL / Host */}
                    {item.url && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                        <div className="min-w-0 flex-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            URL / Host
                          </span>
                          {isHttpUrl(item.url) ? (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate font-medium text-[#5b4ee4] hover:underline dark:text-indigo-300"
                            >
                              <span className="truncate">{item.url}</span>
                              <IconExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <p className="mt-0.5 truncate font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                              {item.url}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue(`url-${item.id}`, item.url)}
                          className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          {copiedKey === `url-${item.id}` ? 'Copied!' : <IconCopy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}

                    {/* Username */}
                    {item.username && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                        <div className="min-w-0 flex-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Username / Login
                          </span>
                          <p className="mt-0.5 truncate font-mono text-[12px] font-semibold text-slate-800 dark:text-slate-200">
                            {item.username}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue(`user-${item.id}`, item.username)}
                          className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          {copiedKey === `user-${item.id}` ? 'Copied!' : <IconCopy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}

                    {/* Password / Secret */}
                    {item.secret && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                        <div className="min-w-0 flex-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Password / Key
                          </span>
                          <p className="mt-0.5 truncate font-mono text-[12px] font-semibold text-slate-800 dark:text-slate-200">
                            {revealed ? item.secret : '••••••••••••••••'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleReveal(item.id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10"
                            title={revealed ? 'Hide secret' : 'Reveal secret'}
                          >
                            {revealed ? <IconEyeOff className="h-3.5 w-3.5" /> : <IconEye className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyValue(`sec-${item.id}`, item.secret)}
                            className="rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10"
                            title="Copy secret"
                          >
                            {copiedKey === `sec-${item.id}` ? 'Copied!' : <IconCopy className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Notes */}
                    {item.notes && (
                      <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-white/[0.02]">
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Notes / Connection Details
                          </span>
                          <button
                            type="button"
                            onClick={() => copyValue(`notes-${item.id}`, item.notes)}
                            className="text-[10px] font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-300"
                          >
                            {copiedKey === `notes-${item.id}` ? 'Copied!' : 'Copy Notes'}
                          </button>
                        </div>
                        <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                          {item.notes}
                        </pre>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
                    <span>
                      Updated by{' '}
                      <strong className="text-slate-600 dark:text-slate-300">
                        {item.updater?.name || item.creator?.name || 'Team'}
                      </strong>
                    </span>
                    <span>{item.updated_at ? new Date(item.updated_at).toLocaleDateString() : ''}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add / Edit Credential Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit "${editing.title}"` : 'Add Workspace Credential'}
        subtitle={`Encrypted storage for ${workspaceDetails.name}`}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Title *</label>
            <input
              type="text"
              required
              autoFocus
              value={form.data.title}
              onChange={(e) => form.setData('title', e.target.value)}
              placeholder="e.g. WordPress Admin, Production Ubuntu VPS, Cloudflare"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
            {form.errors.title && <p className="mt-1 text-xs text-rose-500">{form.errors.title}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Category</label>
              <select
                value={form.data.category}
                onChange={(e) => form.setData('category', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {(CATEGORY_META[cat] || CATEGORY_META.general).label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Environment</label>
              <select
                value={form.data.environment}
                onChange={(e) => form.setData('environment', e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm capitalize text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {environments.map((env) => (
                  <option key={env} value={env} className="capitalize">
                    {env}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Login URL / Server Host
            </label>
            <input
              type="text"
              value={form.data.url}
              onChange={(e) => form.setData('url', e.target.value)}
              placeholder="https://example.com/wp-admin or ssh root@203.0.113.10 -p 22"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Username / Email
            </label>
            <input
              type="text"
              value={form.data.username}
              onChange={(e) => form.setData('username', e.target.value)}
              placeholder="admin@cyberwrath.tech or ubuntu"
              className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password / Token / Secret
              </label>
              <button
                type="button"
                onClick={() => {
                  form.setData('secret', generatePassword());
                  setShowFormSecret(true);
                }}
                className="text-[11px] font-semibold text-[#5b4ee4] hover:underline dark:text-indigo-300"
              >
                Generate Strong Password
              </button>
            </div>
            <div className="relative">
              <input
                type={showFormSecret ? 'text' : 'password'}
                value={form.data.secret}
                onChange={(e) => form.setData('secret', e.target.value)}
                placeholder="Password, SSH passphrase, API key..."
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent pl-3 pr-10 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowFormSecret((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showFormSecret ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Notes (SSH instructions, DB name, 2FA backup, recovery notes)
            </label>
            <textarea
              rows={4}
              value={form.data.notes}
              onChange={(e) => form.setData('notes', e.target.value)}
              placeholder="Port 2222, WP prefix wp_, database name, recovery info..."
              className="w-full rounded-xl border border-slate-300 bg-transparent p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden dark:border-slate-700 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.processing}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4c3fd3] disabled:opacity-60"
            >
              {form.processing ? 'Saving...' : editing ? 'Save Changes' : 'Save Credential'}
            </button>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
