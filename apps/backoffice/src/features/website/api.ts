"use client";

import { useQuery } from "@tanstack/react-query";
import type { Paginated } from "@/lib/api";
import { useTenantApi } from "@/lib/session";
import type { CompanyProfile, Media, SeoMetadata, SeoPage, SeoSettings, Service } from "@/lib/types";

export function useMediaLibrary(search: string, type: "" | "image" | "document" = "") {
  const api = useTenantApi();
  const params = new URLSearchParams({ per_page: "100", search, type });
  return useQuery({
    queryKey: api.key("media", search, type),
    queryFn: () => api.fetch<Paginated<Media>>(`/backoffice/media?${params}`),
    placeholderData: (previous) => previous,
  });
}

export function useCompanyProfile() {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("company-profile"),
    queryFn: async () => (await api.fetch<{ data: CompanyProfile }>("/backoffice/company-profile")).data,
  });
}

export function useServices(search = "") {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("services", search),
    queryFn: async () => (await api.fetch<{ data: Service[] }>(`/backoffice/services?search=${encodeURIComponent(search)}`)).data,
    placeholderData: (previous) => previous,
  });
}

export function useService(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("services", "detail", id),
    queryFn: async () => (await api.fetch<{ data: Service }>(`/backoffice/services/${id}`)).data,
    enabled: id !== null,
  });
}

export function useSeoSettings() {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("seo", "settings"),
    queryFn: async () => (await api.fetch<{ data: SeoSettings }>("/backoffice/seo/settings")).data,
  });
}

export function useSeoPages() {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("seo", "pages"),
    queryFn: async () => (await api.fetch<{ data: SeoPage[] }>("/backoffice/seo/pages")).data,
  });
}

export function useSeoPage(key: string | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("seo", "pages", key),
    queryFn: async () =>
      (await api.fetch<{ data: { key: string; name: string; path: string; seo: SeoMetadata | null } }>(`/backoffice/seo/pages/${key}`)).data,
    enabled: key !== null,
  });
}

/** Ukuran file yang mudah dibaca: 1,2 MB. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}

/** "Bor Sumur Dalam" menjadi "bor-sumur-dalam" (sama seperti Str::slug di API). */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "Rp1.500.000 per titik" dari harga + label; label saja jika harga kosong. */
export function formatPrice(service: Pick<Service, "price" | "price_label">): string | null {
  if (service.price === null) return service.price_label;
  const amount = `Rp${Number(service.price).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;
  return service.price_label ? `${amount} ${service.price_label}` : amount;
}

export const ACCEPTED_UPLOADS = ".jpg,.jpeg,.png,.webp,.gif,.ico,.pdf";
