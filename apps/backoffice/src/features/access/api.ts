"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Paginated } from "@/lib/api";
import { useTenantApi } from "@/lib/session";
import type { Member, PermissionGroup, Role } from "@/lib/types";

export function useMembers(search: string) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("members", search),
    queryFn: () => api.fetch<Paginated<Member>>(`/backoffice/members?per_page=100&search=${encodeURIComponent(search)}`),
    placeholderData: (previous) => previous,
  });
}

export function useRoles(enabled = true) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("roles"),
    queryFn: async () => (await api.fetch<{ data: Role[] }>("/backoffice/roles")).data,
    enabled,
  });
}

export function useRole(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("roles", id),
    queryFn: async () => (await api.fetch<{ data: Role }>(`/backoffice/roles/${id}`)).data,
    enabled: id !== null,
  });
}

export function usePermissionGroups() {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("permissions"),
    queryFn: async () => (await api.fetch<{ data: PermissionGroup[] }>("/backoffice/permissions")).data,
  });
}

/** Mutasi tenant yang menyegarkan daftar anggota, role, dan konteks akses. */
export function useTenantMutation<TInput, TResult = unknown>(
  request: (api: ReturnType<typeof useTenantApi>, input: TInput) => Promise<TResult>,
) {
  const api = useTenantApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: TInput) => request(api, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant", api.tenantId] });
    },
  });
}
