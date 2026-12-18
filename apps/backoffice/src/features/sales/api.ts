"use client";

import { useQuery } from "@tanstack/react-query";
import { PER_PAGE, type Paginated } from "@/lib/api";
import { useTenantApi } from "@/lib/session";
import type { ContactChannel, Customer, CustomerStatus, LeadSource, Project, ProjectStatus, Quotation, QuotationDisplayStatus } from "@/lib/types";

export function useLeadSources(enabled = true) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("lead-sources"),
    queryFn: async () => (await api.fetch<{ data: LeadSource[] }>("/backoffice/lead-sources")).data,
    enabled,
  });
}

export function useCustomers(
  params: { search?: string; status?: "" | CustomerStatus; leadSourceId?: number | null; page?: number; perPage?: number },
  enabled = true,
) {
  const api = useTenantApi();
  const query = new URLSearchParams({
    search: params.search ?? "",
    status: params.status ?? "",
    page: String(params.page ?? 1),
    per_page: String(params.perPage ?? PER_PAGE),
  });
  if (params.leadSourceId) query.set("lead_source_id", String(params.leadSourceId));
  return useQuery({
    queryKey: api.key("customers", query.toString()),
    queryFn: () => api.fetch<Paginated<Customer>>(`/backoffice/customers?${query}`),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useCustomer(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("customers", id),
    queryFn: async () => (await api.fetch<{ data: Customer }>(`/backoffice/customers/${id}`)).data,
    enabled: id !== null,
  });
}

export function useQuotations(params: { search?: string; status?: "" | QuotationDisplayStatus; range?: { from: string; to: string }; page?: number }) {
  const api = useTenantApi();
  const query = new URLSearchParams({
    search: params.search ?? "",
    status: params.status ?? "",
    date_from: params.range?.from ?? "",
    date_to: params.range?.to ?? "",
    page: String(params.page ?? 1),
    per_page: String(PER_PAGE),
  });
  return useQuery({
    queryKey: api.key("quotations", query.toString()),
    queryFn: () => api.fetch<Paginated<Quotation>>(`/backoffice/quotations?${query}`),
    placeholderData: (previous) => previous,
  });
}

export function useQuotation(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("quotations", id),
    queryFn: async () => (await api.fetch<{ data: Quotation }>(`/backoffice/quotations/${id}`)).data,
    enabled: id !== null,
  });
}

export function useProjects(
  params: { search?: string; status?: "" | ProjectStatus; customerId?: number | null; page?: number; perPage?: number },
  enabled = true,
) {
  const api = useTenantApi();
  const query = new URLSearchParams({
    search: params.search ?? "",
    status: params.status ?? "",
    page: String(params.page ?? 1),
    per_page: String(params.perPage ?? PER_PAGE),
  });
  if (params.customerId) query.set("customer_id", String(params.customerId));
  return useQuery({
    queryKey: api.key("projects", query.toString()),
    queryFn: () => api.fetch<Paginated<Project>>(`/backoffice/projects?${query}`),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useProject(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("projects", id),
    queryFn: async () => (await api.fetch<{ data: Project }>(`/backoffice/projects/${id}`)).data,
    enabled: id !== null,
  });
}

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

/** "14485500.00" -> "Rp14.485.500". Sen ditampilkan bila ada. */
export function formatRupiah(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isInteger(amount)
    ? rupiah.format(amount)
    : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 2 }).format(amount);
}

/** "80.00" -> "80", "1.50" -> "1,5". */
export function formatQuantity(value: string | number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(value));
}

export const CUSTOMER_STATUS: Record<CustomerStatus, { label: string; hint: string }> = {
  lead: { label: "Lead", hint: "Baru bertanya, belum jelas butuh apa." },
  prospect: { label: "Prospek", hint: "Serius, sedang dibuatkan atau menimbang penawaran." },
  customer: { label: "Customer", hint: "Sudah setuju atau pernah memakai jasa." },
  inactive: { label: "Tidak aktif", hint: "Tidak lanjut atau tidak bisa dihubungi." },
};

export const CONTACT_CHANNELS: Record<ContactChannel, string> = {
  whatsapp: "WhatsApp",
  phone: "Telepon",
  email: "Email",
  walk_in: "Datang langsung",
  other: "Lainnya",
};

export const QUOTATION_STATUS: Record<QuotationDisplayStatus, string> = {
  draft: "Draf",
  sent: "Terkirim",
  expired: "Kedaluwarsa",
  approved: "Disetujui",
  rejected: "Ditolak",
};

export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  draft: "Draf",
  approved: "Disetujui",
  in_progress: "Dikerjakan",
  on_hold: "Ditunda",
  completed: "Selesai",
  cancelled: "Batal",
};

/** Tautan wa.me dari nomor lokal (08xx -> 628xx). */
export function whatsappUrl(number: string | null | undefined, text?: string): string | null {
  if (!number) return null;
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
