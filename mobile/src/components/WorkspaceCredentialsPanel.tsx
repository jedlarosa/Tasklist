"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, workspaceApi } from "@/lib/api";
import type {
  CredentialCategory,
  CredentialEnvironment,
  WorkspaceCredential,
  WorkspaceSummary,
} from "@/lib/types";

interface Props {
  workspace: WorkspaceSummary;
  onBack: () => void;
  onCredentialsChanged?: () => Promise<void>;
}

const CATEGORIES: Array<{ key: CredentialCategory; label: string; badge: string }> = [
  { key: "wordpress", label: "WordPress", badge: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  { key: "server", label: "Server / SSH", badge: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
  { key: "database", label: "Database", badge: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  { key: "hosting", label: "Hosting", badge: "bg-indigo-50 text-[#5b4ee4] dark:bg-indigo-500/15 dark:text-indigo-300" },
  { key: "domain", label: "Domain / DNS", badge: "bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300" },
  { key: "api", label: "API / Keys", badge: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { key: "email", label: "Email / SMTP", badge: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  { key: "general", label: "General", badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
];

const ENVIRONMENTS: CredentialEnvironment[] = ["production", "staging", "development", "other"];

function isHttpUrl(value?: string | null): boolean {
  return Boolean(value && /^https?:\/\//i.test(value.trim()));
}

function CredentialFormModal({
  workspaceId,
  credential,
  onClose,
  onSaved,
}: {
  workspaceId: number;
  credential: WorkspaceCredential | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(credential?.title || "");
  const [category, setCategory] = useState<CredentialCategory>(credential?.category || "wordpress");
  const [environment, setEnvironment] = useState<CredentialEnvironment>(
    credential?.environment || "production"
  );
  const [url, setUrl] = useState(credential?.url || "");
  const [username, setUsername] = useState(credential?.username || "");
  const [secret, setSecret] = useState(credential?.secret || "");
  const [notes, setNotes] = useState(credential?.notes || "");
  const [showSecret, setShowSecret] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError("");
    const payload = {
      title: title.trim(),
      category,
      environment,
      url: url.trim() || null,
      username: username.trim() || null,
      secret: secret || null,
      notes: notes || null,
    };

    try {
      if (credential) {
        await workspaceApi.updateCredential(workspaceId, credential.id, payload);
      } else {
        await workspaceApi.createCredential(workspaceId, payload);
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save credential.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#111625]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {credential ? "Edit Credential" : "Add Credential"}
            </h3>
            <p className="text-xs text-slate-400">Encrypted WordPress, SSH, server, or login note.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void submit(e)} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. WordPress Admin, Root VPS"
              className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CredentialCategory)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Environment
              </label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as CredentialEnvironment)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs capitalize dark:border-slate-700 dark:bg-slate-900"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env} className="capitalize">
                    {env}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Login URL / Host
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://site.com/wp-admin or ssh root@ip"
              className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-3 text-xs dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Username / Email
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin or root"
              className="h-9 w-full rounded-xl border border-slate-200 bg-transparent px-3 font-mono text-xs dark:border-slate-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Password / Token
            </label>
            <div className="relative">
              <input
                type={showSecret ? "text" : "password"}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Password, SSH key phrase, API token"
                className="h-9 w-full rounded-xl border border-slate-200 bg-transparent pl-3 pr-9 font-mono text-xs dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="SSH port, DB details, backup codes, host instructions..."
              className="w-full rounded-xl border border-slate-200 bg-transparent p-2.5 font-mono text-xs dark:border-slate-700"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#5b4ee4] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function WorkspaceCredentialsPanel({
  workspace,
  onBack,
  onCredentialsChanged,
}: Props) {
  const [items, setItems] = useState<WorkspaceCredential[]>([]);
  const [canManage, setCanManage] = useState(Boolean(workspace.can_manage_credentials));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | CredentialCategory>("all");
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ open: boolean; item: WorkspaceCredential | null }>({
    open: false,
    item: null,
  });

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await workspaceApi.credentials(workspace.id);
      setItems(res.data || []);
      setCanManage(Boolean(res.can_manage));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load credentials.");
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    let cancelled = false;
    workspaceApi
      .credentials(workspace.id)
      .then((res) => {
        if (cancelled) return;
        setItems(res.data || []);
        setCanManage(Boolean(res.can_manage));
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Failed to load credentials.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [workspace.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (catFilter !== "all" && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.url || "").toLowerCase().includes(q) ||
        (item.username || "").toLowerCase().includes(q) ||
        (item.notes || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, catFilter]);

  const copyText = (key: string, text?: string | null) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1600);
  };

  const handleDelete = async (item: WorkspaceCredential) => {
    if (!confirm(`Delete credential "${item.title}"?`)) return;
    try {
      await workspaceApi.deleteCredential(workspace.id, item.id);
      await reload();
      if (onCredentialsChanged) await onCredentialsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete credential.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-indigo-50/50 p-4 dark:border-slate-800 dark:from-[#111625] dark:via-[#111625] dark:to-indigo-950/20">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            title="Back to Workspaces"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {workspace.name} • Credentials
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" /> Encrypted
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              WordPress logins, SSH access, database passwords, and technical notes.
            </p>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setModalState({ open: true, item: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5b4ee4] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#4c3fd3]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Credential
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111625]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search WordPress, VPS IP, username, or notes..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-white/[0.03]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFilter("all")}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
              catFilter === "all"
                ? "bg-[#5b4ee4] text-white"
                : "bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-slate-300"
            }`}
          >
            All ({items.length})
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCatFilter(c.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                catFilter === c.key
                  ? "bg-[#5b4ee4] text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-slate-300"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-[#111625]">
          Loading encrypted credentials...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111625]">
          <KeyRound className="mx-auto mb-2 h-6 w-6 text-slate-400" />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            No credentials found
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filtered.map((item) => {
            const cat = CATEGORIES.find((c) => c.key === item.category) || CATEGORIES[7];
            const revealed = Boolean(revealedIds[item.id]);

            return (
              <div
                key={item.id}
                className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111625]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cat.badge}`}>
                        {cat.label}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {item.environment}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h4>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setModalState({ open: true, item })}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 dark:border-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-500 dark:border-rose-500/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {item.url && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold text-slate-400">URL / Host</span>
                      {isHttpUrl(item.url) ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1 truncate font-medium text-[#5b4ee4] dark:text-indigo-300"
                        >
                          <span className="truncate">{item.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <p className="truncate font-mono text-[11px]">{item.url}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`url-${item.id}`, item.url)}
                      className="shrink-0 text-[10px] font-semibold text-slate-500"
                    >
                      {copiedKey === `url-${item.id}` ? "Copied" : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}

                {item.username && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold text-slate-400">Username</span>
                      <p className="truncate font-mono text-[11px] font-semibold">{item.username}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`user-${item.id}`, item.username)}
                      className="shrink-0 text-[10px] font-semibold text-slate-500"
                    >
                      {copiedKey === `user-${item.id}` ? "Copied" : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}

                {item.secret && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold text-slate-400">
                        Password / Secret
                      </span>
                      <p className="truncate font-mono text-[11px] font-semibold">
                        {revealed ? item.secret : "••••••••••••"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="text-slate-500"
                      >
                        {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`sec-${item.id}`, item.secret)}
                        className="text-[10px] font-semibold text-slate-500"
                      >
                        {copiedKey === `sec-${item.id}` ? "Copied" : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {item.notes && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 dark:border-slate-800 dark:bg-white/[0.02]">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-slate-400">Notes</span>
                      <button
                        type="button"
                        onClick={() => copyText(`notes-${item.id}`, item.notes)}
                        className="text-[10px] font-semibold text-[#5b4ee4] dark:text-indigo-300"
                      >
                        {copiedKey === `notes-${item.id}` ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {item.notes}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalState.open && (
        <CredentialFormModal
          key={modalState.item?.id ?? "new"}
          workspaceId={workspace.id}
          credential={modalState.item}
          onClose={() => setModalState({ open: false, item: null })}
          onSaved={async () => {
            await reload();
            if (onCredentialsChanged) await onCredentialsChanged();
          }}
        />
      )}
    </div>
  );
}
