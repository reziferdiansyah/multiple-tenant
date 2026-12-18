"use client";

import { useQuery } from "@tanstack/react-query";
import type { Paginated } from "@/lib/api";
import { isoDate } from "@/lib/format";
import { useTenantApi } from "@/lib/session";
import type { Account, AccountType, Dashboard, Expense, Invoice, InvoiceDisplayStatus, Payment, PaymentMethod, WithSummary } from "@/lib/types";

function search(params: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== null && value !== undefined && value !== "") query.set(key, String(value));
  return query.toString();
}

export function useAccounts(enabled = true) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("accounts"),
    queryFn: async () => (await api.fetch<{ data: Account[] }>("/backoffice/accounts")).data,
    enabled,
  });
}

export type InvoiceFilter = "" | InvoiceDisplayStatus | "unpaid";

export function useInvoices(
  params: { search?: string; status?: InvoiceFilter; customerId?: number | null; projectId?: number | null; page?: number; perPage?: number },
  enabled = true,
) {
  const api = useTenantApi();
  const query = search({
    search: params.search,
    status: params.status,
    customer_id: params.customerId,
    project_id: params.projectId,
    page: params.page ?? 1,
    per_page: params.perPage ?? 20,
  });
  return useQuery({
    queryKey: api.key("invoices", query),
    queryFn: () => api.fetch<Paginated<Invoice>>(`/backoffice/invoices?${query}`),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useInvoice(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("invoices", id),
    queryFn: async () => (await api.fetch<{ data: Invoice }>(`/backoffice/invoices/${id}`)).data,
    enabled: id !== null,
  });
}

export type DateRange = { from: string; to: string };

export function usePayments(params: { search?: string; method?: "" | PaymentMethod; cashAccountId?: number | null; range?: DateRange; page?: number }) {
  const api = useTenantApi();
  const query = search({
    search: params.search,
    method: params.method,
    cash_account_id: params.cashAccountId,
    date_from: params.range?.from,
    date_to: params.range?.to,
    page: params.page ?? 1,
    per_page: 20,
  });
  return useQuery({
    queryKey: api.key("payments", query),
    queryFn: () => api.fetch<WithSummary<Paginated<Payment>>>(`/backoffice/payments?${query}`),
    placeholderData: (previous) => previous,
  });
}

export function useExpenses(
  params: { search?: string; accountId?: number | null; projectId?: number | null; range?: DateRange; page?: number; perPage?: number },
  enabled = true,
) {
  const api = useTenantApi();
  const query = search({
    search: params.search,
    account_id: params.accountId,
    project_id: params.projectId,
    date_from: params.range?.from,
    date_to: params.range?.to,
    page: params.page ?? 1,
    per_page: params.perPage ?? 20,
  });
  return useQuery({
    queryKey: api.key("expenses", query),
    queryFn: () => api.fetch<WithSummary<Paginated<Expense>>>(`/backoffice/expenses?${query}`),
    placeholderData: (previous) => previous,
    enabled,
  });
}

export function useExpense(id: number | null) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("expenses", id),
    queryFn: async () => (await api.fetch<{ data: Expense }>(`/backoffice/expenses/${id}`)).data,
    enabled: id !== null,
  });
}

export function useDashboard(months = 6) {
  const api = useTenantApi();
  return useQuery({
    queryKey: api.key("dashboard", months),
    queryFn: async () => (await api.fetch<{ data: Dashboard }>(`/backoffice/dashboard?months=${months}`)).data,
  });
}

export const INVOICE_STATUS: Record<InvoiceDisplayStatus, string> = {
  draft: "Draf",
  issued: "Belum dibayar",
  overdue: "Lewat jatuh tempo",
  partial: "Dibayar sebagian",
  paid: "Lunas",
  cancelled: "Dibatalkan",
};

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  transfer: "Transfer bank",
  cash: "Tunai",
  qris: "QRIS / e-wallet",
  other: "Lainnya",
};

export const ACCOUNT_TYPES: Record<AccountType, { label: string; hint: string }> = {
  cash: { label: "Kas & Bank", hint: "Tempat uang disimpan: kas tunai, rekening bank." },
  income: { label: "Pendapatan", hint: "Jenis uang masuk saat customer membayar invoice." },
  expense: { label: "Biaya", hint: "Pos pengeluaran, misalnya Bensin & Solar atau Upah Pekerja." },
};

/** "Kas Tunai" atau "5-103 · Bensin & Solar". */
export function accountLabel(account: Pick<Account, "code" | "name">): string {
  return account.code ? `${account.code} · ${account.name}` : account.name;
}

/** Rentang bawaan filter: bulan ini. */
export function thisMonth(): DateRange {
  const now = new Date();
  return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
}
