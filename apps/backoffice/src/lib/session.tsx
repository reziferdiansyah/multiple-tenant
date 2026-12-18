"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import type { Me, TenantContextData } from "@/lib/types";

const STORAGE_KEY = "cp.activeTenantId";

type SessionValue = {
  status: "loading" | "authenticated" | "guest";
  me: Me | null;
  /** Tenant aktif (dikirim sebagai X-Tenant-Id). */
  tenantId: number | null;
  context: TenantContextData | null;
  contextStatus: "idle" | "loading" | "ready" | "error";
  can: (permission: string) => boolean;
  hasModule: (slug: string) => boolean;
  login: (email: string, password: string) => Promise<Me>;
  logout: () => Promise<void>;
  selectTenant: (id: number | null) => void;
};

const SessionContext = createContext<SessionValue | null>(null);

function readStoredTenant(): number | null {
  if (typeof window === "undefined") return null;
  const value = Number(window.localStorage.getItem(STORAGE_KEY));
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [storedTenantId, setTenantId] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // localStorage hanya tersedia di browser; dibaca sekali setelah mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTenantId(readStoredTenant());
    setHydrated(true);
  }, []);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await apiFetch<{ data: Me }>("/backoffice/me")).data;
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const me = meQuery.data ?? null;

  const selectTenant = useCallback(
    (id: number | null) => {
      if (id === null) window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, String(id));
      setTenantId(id);
      // Data tenant lama tidak boleh tampil di tenant baru.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === "tenant" });
    },
    [queryClient],
  );

  // Tenant tersimpan yang sudah tidak dapat diakses diabaikan; satu-satunya tenant dipilih otomatis.
  const tenantId = useMemo(() => {
    if (!me || !hydrated) return storedTenantId;
    if (storedTenantId !== null && !me.tenants.some((t) => t.id === storedTenantId)) return null;
    if (storedTenantId === null && me.tenants.length === 1 && !me.user.is_super_admin) return me.tenants[0].id;
    return storedTenantId;
  }, [me, hydrated, storedTenantId]);

  const contextQuery = useQuery({
    queryKey: ["tenant", tenantId, "context"],
    queryFn: async () =>
      (await apiFetch<{ data: TenantContextData }>("/backoffice/context", { tenantId })).data,
    enabled: !!me && tenantId !== null,
    retry: false,
  });

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await apiFetch<{ data: Me }>("/backoffice/auth/login", {
        method: "POST",
        body: { email, password },
      });
      queryClient.setQueryData(["me"], result.data);
      return result.data;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await apiFetch("/backoffice/auth/logout", { method: "POST" }).catch(() => undefined);
    window.localStorage.removeItem(STORAGE_KEY);
    setTenantId(null);
    queryClient.clear();
    queryClient.setQueryData(["me"], null);
  }, [queryClient]);

  const context = contextQuery.data ?? null;

  const value = useMemo<SessionValue>(
    () => ({
      status: meQuery.isPending || !hydrated ? "loading" : me ? "authenticated" : "guest",
      me,
      tenantId,
      context,
      contextStatus:
        tenantId === null
          ? "idle"
          : contextQuery.isError
            ? "error"
            : contextQuery.isPending
              ? "loading"
              : "ready",
      can: (permission) => !!context?.permissions.includes(permission),
      hasModule: (slug) => !!context?.modules.some((m) => m.slug === slug),
      login,
      logout,
      selectTenant,
    }),
    [meQuery.isPending, hydrated, me, tenantId, context, contextQuery.isError, contextQuery.isPending, login, logout, selectTenant],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession harus dipakai di dalam SessionProvider");
  return value;
}

/**
 * Fetcher yang otomatis mengirim tenant aktif. Query key tenant diawali "tenant"
 * agar dibersihkan saat tenant berganti.
 */
export function useTenantApi() {
  const { tenantId } = useSession();

  return useMemo(
    () => ({
      tenantId,
      key: (...parts: unknown[]) => ["tenant", tenantId, ...parts],
      fetch: <T,>(path: string, options: Parameters<typeof apiFetch>[1] = {}) =>
        apiFetch<T>(path, { ...options, tenantId }),
    }),
    [tenantId],
  );
}
