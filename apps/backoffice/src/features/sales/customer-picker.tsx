"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { Customer, CustomerStatus } from "@/lib/types";
import { CUSTOMER_STATUS, useCustomers } from "./api";

type Picked = Pick<Customer, "id" | "customer_number" | "name"> & Partial<Pick<Customer, "company_name" | "phone" | "whatsapp">>;

/**
 * Pilih customer dengan mengetik nama, nomor, atau telepon. Bisa langsung menambah
 * customer baru tanpa meninggalkan form.
 */
export function CustomerPicker({
  value,
  onChange,
  error,
  disabled,
  canCreate,
}: {
  value: Picked | null;
  onChange: (customer: Picked | null) => void;
  error?: string;
  disabled?: boolean;
  canCreate?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState<string | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const customers = useCustomers({ search: query.trim(), perPage: 8 }, open);
  const results = customers.data?.data ?? [];

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function pick(customer: Picked) {
    onChange(customer);
    setOpen(false);
    setQuery("");
  }

  if (value && !open) {
    return (
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink">Customer</span>
        <div className="flex items-center gap-3 rounded-[var(--radius-control)] border border-line bg-canvas px-3 py-2">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-panel text-ink-muted">
            <Icon name="user" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{value.name}</p>
            <p className="truncate text-xs text-ink-muted">{[value.customer_number, value.company_name, value.whatsapp ?? value.phone].filter(Boolean).join(" · ")}</p>
          </div>
          {!disabled && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
              Ganti
            </Button>
          )}
        </div>
        {error && <p className="text-xs text-danger-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1.5" ref={wrapper}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        Customer
      </label>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-invalid={!!error}
          autoComplete="off"
          disabled={disabled}
          placeholder="Ketik nama, nomor, atau telepon customer"
          className="pl-9"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && open && results[active]) {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {open && (
          <div id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface shadow-[var(--shadow-overlay)]">
            {customers.isPending ? (
              <p className="px-3 py-3 text-sm text-ink-muted">Mencari…</p>
            ) : results.length === 0 ? (
              <p className="px-3 py-3 text-sm text-ink-muted">{query.trim() ? "Customer tidak ditemukan." : "Belum ada customer."}</p>
            ) : (
              <ul className="max-h-72 overflow-y-auto py-1">
                {results.map((customer, index) => (
                  <li key={customer.id} role="option" aria-selected={index === active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => pick(customer)}
                      className={cn("flex w-full cursor-pointer flex-col items-start px-3 py-2 text-left", index === active && "bg-panel")}
                    >
                      <span className="text-sm font-medium text-ink">{customer.name}</span>
                      <span className="text-xs text-ink-muted">{[customer.customer_number, customer.company_name, customer.whatsapp ?? customer.phone].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => (setCreating(query.trim()), setOpen(false))}
                className="flex w-full cursor-pointer items-center gap-2 border-t border-line px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-panel"
              >
                <Icon name="plus" className="h-4 w-4 text-ink-muted" />
                {query.trim() ? `Tambah customer "${query.trim()}"` : "Tambah customer baru"}
              </button>
            )}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-danger-600">{error}</p>}
      {creating !== null && <QuickCustomerDialog initialName={creating} onClose={() => setCreating(null)} onCreated={pick} />}
    </div>
  );
}

/** Tambah customer singkat (nama + kontak). Data lengkap bisa diisi nanti di menu Customer. */
function QuickCustomerDialog({ initialName, onClose, onCreated }: { initialName: string; onClose: () => void; onCreated: (customer: Customer) => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: initialName, whatsapp: "", status: "prospect" as CustomerStatus });
  const create = useTenantMutation((api, body: typeof form) =>
    api.fetch<{ data: Customer }>("/backoffice/customers", { method: "POST", body: { ...body, whatsapp: body.whatsapp.trim() || null, contact_channel: body.whatsapp.trim() ? "whatsapp" : null } }),
  );
  const error = create.error instanceof ApiError ? create.error : null;

  const submit = () =>
    create.mutate(form, {
      onSuccess: (result) => {
        toast.success("Customer ditambahkan", result.data.customer_number);
        onCreated(result.data);
        onClose();
      },
      onError: (e) => !(e instanceof ApiError && e.status === 422) && toast.error("Customer gagal ditambahkan", errorMessage(e)),
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Tambah customer"
      description="Isi yang penting dulu. Alamat dan sumber lead bisa dilengkapi nanti di menu Customer."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button loading={create.isPending} disabled={!form.name.trim()} onClick={submit}>
            Tambah customer
          </Button>
        </>
      }
    >
      <div className="space-y-4" onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT" && (e.preventDefault(), submit())}>
        <Field label="Nama" error={error?.field("name")}>
          {(p) => <Input {...p} autoFocus maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
        </Field>
        <Field label="Nomor WhatsApp" error={error?.field("whatsapp")} hint="Boleh dikosongkan.">
          {(p) => <Input {...p} inputMode="tel" placeholder="0812-3456-7890" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />}
        </Field>
        <Field label="Status" hint={CUSTOMER_STATUS[form.status].hint}>
          {(p) => (
            <Select {...p} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CustomerStatus })}>
              {(Object.keys(CUSTOMER_STATUS) as CustomerStatus[]).map((s) => (
                <option key={s} value={s}>
                  {CUSTOMER_STATUS[s].label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
    </Dialog>
  );
}
