"use client";

import React, { useState } from "react";
import { Server, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError, getApiBaseUrl, setApiBaseUrl } from "@/lib/api";

export default function AuthScreen() {
  const { login, register } = useAuth();

  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl());
  const [showServerConfig, setShowServerConfig] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    setApiBaseUrl(serverUrl);

    try {
      if (mode === "login") {
        await login(username.trim(), password);
      } else if (mode === "register") {
        await register({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
          workspace_name: workspaceName.trim() || undefined,
        });
      } else if (mode === "forgot") {
        const { authApi } = await import("@/lib/api");
        const res = await authApi.forgotPassword(email.trim());
        setNotice(res.message || "Reset link sent to your email.");
        setMode("reset");
      } else if (mode === "reset") {
        const { authApi } = await import("@/lib/api");
        const res = await authApi.resetPassword({
          token: resetToken.trim(),
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
        });
        setNotice(res.message || "Password reset! You can sign in now.");
        setPassword("");
        setPasswordConfirmation("");
        setMode("login");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const firstFieldErr = err.errors ? Object.values(err.errors).flat()[0] : null;
        setError(firstFieldErr || err.message);
      } else {
        setError(
          `Cannot reach Laravel API at ${getApiBaseUrl()}. Make sure the server is running.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f8fafc] px-4 py-8 dark:bg-[#090d16]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-[#111625]">
        {/* Brand */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7b68ee] via-[#5b4ee4] to-[#0ea5e9] text-sm font-black text-white shadow-sm">
              CW
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">CyberWrath Tasks</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sanctum API • Desktop &amp; Mobile
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            title="Configure API Server"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-white/[0.06]"
          >
            <Server className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
              setNotice("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "login" || mode === "forgot" || mode === "reset"
                ? "bg-white text-slate-900 shadow-xs dark:bg-[#1c2336] dark:text-white"
                : "text-slate-500"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
              setNotice("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "register"
                ? "bg-white text-slate-900 shadow-xs dark:bg-[#1c2336] dark:text-white"
                : "text-slate-500"
            }`}
          >
            Create Account
          </button>
        </div>

        {showServerConfig && (
          <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Laravel API Base URL
            </label>
            <input
              type="url"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="http://localhost:8000"
              className="h-9 w-full rounded-lg border border-indigo-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
              On physical mobile devices, use your LAN IP (e.g. http://192.168.1.50:8000) or production HTTPS domain.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jed La Rosa"
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          {(mode === "register" || mode === "forgot" || mode === "reset") && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@cyberwrath.tech"
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          {mode === "reset" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reset Token (from email link)
              </label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token..."
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          {(mode === "login" || mode === "register") && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {mode === "login" ? "Email or Username" : "Username"}
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={mode === "login" ? "jed@cyberwrath.tech" : "jed"}
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Workspace Name (optional)
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="CyberWrath Studio"
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          {mode !== "forgot" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {mode === "reset" ? "New Password" : "Password"}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          {(mode === "register" || mode === "reset") && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Confirm Password
              </label>
              <input
                type="password"
                required
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm focus:border-[#5b4ee4] focus:outline-hidden dark:border-slate-700"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-[#5b4ee4] text-sm font-semibold text-white shadow-sm transition hover:bg-[#4c3fd3] disabled:opacity-60"
          >
            {submitting
              ? "Connecting..."
              : mode === "login"
                ? "Sign In with Sanctum"
                : mode === "register"
                  ? "Create Account"
                  : mode === "forgot"
                    ? "Send Password Reset Email"
                    : "Reset Password"}
          </button>

          <div className="flex items-center justify-between pt-1 text-[11px]">
            {mode === "login" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setError("");
                    setNotice("");
                  }}
                  className="font-semibold text-[#5b4ee4] hover:underline"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("reset");
                    setError("");
                    setNotice("");
                  }}
                  className="text-slate-500 hover:underline dark:text-slate-400"
                >
                  Have a token?
                </button>
              </>
            )}
            {(mode === "forgot" || mode === "reset") && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                  setNotice("");
                }}
                className="font-semibold text-[#5b4ee4] hover:underline"
              >
                ← Back to Sign In
              </button>
            )}
          </div>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          <span>Connected to {serverUrl}</span>
        </div>
      </div>
    </div>
  );
}
