"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi, getToken, setToken, workspaceApi } from "@/lib/api";
import type { TaskStatus, UserSummary, WorkspaceSummary } from "@/lib/types";

interface AuthContextValue {
  loading: boolean;
  user: UserSummary | null;
  currentWorkspace: WorkspaceSummary | null;
  workspaces: WorkspaceSummary[];
  statuses: TaskStatus[];
  permissions: string[];
  login: (username: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    password_confirmation: string;
    workspace_name?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  switchWorkspace: (workspaceId: number) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [currentWorkspace, setCurrentWorkspace] = useState<WorkspaceSummary | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);

  const applySession = useCallback(
    (payload: {
      user: UserSummary;
      current_workspace: WorkspaceSummary | null;
      workspaces: WorkspaceSummary[];
      permissions: string[];
      token?: string;
    }) => {
      if (payload.token) {
        setToken(payload.token);
      }
      setUser(payload.user);
      setCurrentWorkspace(payload.current_workspace);
      setWorkspaces(payload.workspaces || []);
      setPermissions(payload.permissions || []);
    },
    []
  );

  const refreshSession = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setCurrentWorkspace(null);
      setWorkspaces([]);
      setPermissions([]);
      setLoading(false);
      return;
    }

    try {
      const me = await authApi.me();
      applySession(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    let cancelled = false;
    const token = getToken();
    if (!token) {
      Promise.resolve().then(() => {
        if (!cancelled) setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    authApi
      .me()
      .then((me) => {
        if (!cancelled) applySession(me);
      })
      .catch(() => {
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const login = async (username: string, password: string) => {
    const res = await authApi.login(username, password);
    applySession(res);
  };

  const register = async (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    password_confirmation: string;
    workspace_name?: string;
  }) => {
    const res = await authApi.register(payload);
    applySession(res);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore token errors on logout
    } finally {
      setToken(null);
      setUser(null);
      setCurrentWorkspace(null);
      setWorkspaces([]);
      setPermissions([]);
    }
  };

  const switchWorkspace = async (workspaceId: number) => {
    await workspaceApi.switchWorkspace(workspaceId);
    await refreshSession();
  };

  return (
    <AuthContext.Provider
      value={{
        loading,
        user,
        currentWorkspace,
        workspaces,
        statuses: currentWorkspace?.statuses || [],
        permissions,
        login,
        register,
        logout,
        switchWorkspace,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
