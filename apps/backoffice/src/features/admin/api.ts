"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, PER_PAGE, type Paginated } from "@/lib/api";
import type { AdminTenant, TenantApiKey, TenantDomain, TenantModuleState } from "@/lib/types";

const base = "/backoffice/admin/tenants";

export function useAdminTenants(search: string, page = 1) {
  return useQuery({
    queryKey: ["admin", "tenants", search, page],
    queryFn: () => apiFetch<Paginated<AdminTenant>>(`${base}?page=${page}&per_page=${PER_PAGE}&search=${encodeURIComponent(search)}`),
    placeholderData: (previous) => previous,
  });
}

export function useAdminTenant(id: number) {
  return useQuery({
    queryKey: ["admin", "tenants", id],
    queryFn: async () => (await apiFetch<{ data: AdminTenant }>(`${base}/${id}`)).data,
  });
}

export function useTenantDomains(id: number) {
  return useQuery({
    queryKey: ["admin", "tenants", id, "domains"],
    queryFn: async () => (await apiFetch<{ data: TenantDomain[] }>(`${base}/${id}/domains`)).data,
  });
}

export function useTenantModules(id: number) {
  return useQuery({
    queryKey: ["admin", "tenants", id, "modules"],
    queryFn: async () => (await apiFetch<{ data: TenantModuleState[] }>(`${base}/${id}/modules`)).data,
  });
}

export function useTenantApiKeys(id: number) {
  return useQuery({
    queryKey: ["admin", "tenants", id, "api-keys"],
    queryFn: async () => (await apiFetch<{ data: TenantApiKey[] }>(`${base}/${id}/api-keys`)).data,
  });
}

export type TenantWebsiteSync = {
  url: string | null;
  has_secret: boolean;
  last_status: "success" | "failed" | null;
  last_message: string | null;
  last_sent_at: string | null;
};

export function useTenantWebsite(id: number) {
  return useQuery({
    queryKey: ["admin", "tenants", id, "website"],
    queryFn: async () => (await apiFetch<{ data: TenantWebsiteSync }>(`${base}/${id}/website`)).data,
  });
}

/** Mutasi admin yang menyegarkan semua data admin dan sesi (daftar tenant di /me). */
export function useAdminMutation<TInput, TResult = unknown>(request: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

export const adminApi = {
  updateWebsite: (id: number, url: string | null) => apiFetch<{ data: TenantWebsiteSync }>(`${base}/${id}/website`, { method: "PUT", body: { url } }),
  rotateWebsiteSecret: (id: number) =>
    apiFetch<{ data: TenantWebsiteSync; meta: { plain_secret: string } }>(`${base}/${id}/website/secret`, { method: "POST" }),
  testWebsite: (id: number) => apiFetch<{ data: TenantWebsiteSync; meta: { ok: boolean; message: string } }>(`${base}/${id}/website/test`, { method: "POST" }),
  createTenant: (body: unknown) => apiFetch<{ data: AdminTenant }>(base, { method: "POST", body }),
  updateTenant: (id: number, body: unknown) => apiFetch<{ data: AdminTenant }>(`${base}/${id}`, { method: "PATCH", body }),
  addDomain: (id: number, body: unknown) => apiFetch(`${base}/${id}/domains`, { method: "POST", body }),
  makePrimary: (id: number, domainId: number) => apiFetch(`${base}/${id}/domains/${domainId}/primary`, { method: "POST" }),
  removeDomain: (id: number, domainId: number) => apiFetch(`${base}/${id}/domains/${domainId}`, { method: "DELETE" }),
  saveModules: (id: number, modules: string[]) => apiFetch(`${base}/${id}/modules`, { method: "PUT", body: { modules } }),
  createKey: (id: number, name: string) =>
    apiFetch<{ data: TenantApiKey; meta: { plain_key: string } }>(`${base}/${id}/api-keys`, { method: "POST", body: { name } }),
  revokeKey: (id: number, keyId: number) => apiFetch(`${base}/${id}/api-keys/${keyId}`, { method: "DELETE" }),
};
