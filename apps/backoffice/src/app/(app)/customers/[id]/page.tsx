"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { CONTACT_CHANNELS, CUSTOMER_STATUS, formatRupiah, useCustomer, useLeadSources, whatsappUrl } from "@/features/sales/api";
import { CustomerStatusBadge, ProjectStatusBadge, QuotationStatusBadge } from "@/features/sales/status";
import { ApiError } from "@/lib/api";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { ContactChannel, Customer, CustomerStatus } from "@/lib/types";

/** /customers/new untuk menambah, /customers/{id} untuk melihat dan mengubah. */
export default function CustomerEditorPage() {
  return (
    <RequirePermission permission="customers.view">
      <CustomerLoader />
    </RequirePermission>
  );
}

function CustomerLoader() {
  const params = useParams<{ id: string }>();
  const isNew = params.id === "new";
  const customer = useCustomer(isNew ? null : Number(params.id));

  if (!isNew && customer.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-64" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  if (customer.isError) return <Alert tone="danger">{errorMessage(customer.error)}</Alert>;

  return <CustomerEditor key={customer.data?.id ?? "new"} customer={isNew ? null : customer.data!} />;
}

type Form = {
  name: string;
  company_name: string;
  whatsapp: string;
  phone: string;
  email: string;
  address: string;
  status: CustomerStatus;
  lead_source_id: string;
  lead_source_detail: string;
  contact_channel: "" | ContactChannel;
  notes: string;
};

function CustomerEditor({ customer }: { customer: Customer | null }) {
  const router = useRouter();
  const toast = useToast();
  const { can } = useSession();
  const readOnly = !can(customer ? "customers.update" : "customers.create");
  const sources = useLeadSources();

  const [form, setForm] = useState<Form>({
    name: customer?.name ?? "",
    company_name: customer?.company_name ?? "",
    whatsapp: customer?.whatsapp ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    status: customer?.status ?? "lead",
    lead_source_id: customer?.lead_source_id ? String(customer.lead_source_id) : "",
    lead_source_detail: customer?.lead_source_detail ?? "",
    contact_channel: customer?.contact_channel ?? "",
    notes: customer?.notes ?? "",
  });
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useTenantMutation((api, f: Form) => {
    const text = (v: string) => v.trim() || null;
    const body = {
      name: f.name.trim(),
      company_name: text(f.company_name),
      whatsapp: text(f.whatsapp),
      phone: text(f.phone),
      email: text(f.email),
      address: text(f.address),
      status: f.status,
      lead_source_id: f.lead_source_id ? Number(f.lead_source_id) : null,
      lead_source_detail: text(f.lead_source_detail),
      contact_channel: f.contact_channel || null,
      notes: text(f.notes),
    };
    return customer
      ? api.fetch<{ data: Customer }>(`/backoffice/customers/${customer.id}`, { method: "PATCH", body })
      : api.fetch<{ data: Customer }>("/backoffice/customers", { method: "POST", body });
  });
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);
  // Sumber nonaktif tetap tampil jika sedang dipakai customer ini.
  const sourceOptions = (sources.data ?? []).filter((s) => s.is_active || String(s.id) === form.lead_source_id);
  const wa = whatsappUrl(customer?.whatsapp);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(form, {
          onSuccess: (result) => {
            toast.success(customer ? "Perubahan customer disimpan" : "Customer ditambahkan", result.data.customer_number);
            if (!customer) router.replace(`/customers/${result.data.id}`);
          },
          onError: (e) => toast.error("Customer belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
        });
      }}
    >
      <PageHeader
        title={customer ? customer.name : "Tambah customer"}
        backHref="/customers"
        badge={customer && <CustomerStatusBadge status={customer.status} />}
        actions={
          customer &&
          wa && (
            <ButtonLink href={wa} variant="secondary">
              <Icon name="messageCircle" />
              Chat WhatsApp
            </ButtonLink>
          )
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <fieldset disabled={readOnly} className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Data customer" icon="user" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Nama" error={err("name")}>
                  {(p) => <Input {...p} required maxLength={150} placeholder="Pak Budi" value={form.name} onChange={(e) => set("name", e.target.value)} />}
                </Field>
              </div>
              <Field label="Nomor WhatsApp" error={err("whatsapp")}>
                {(p) => <Input {...p} inputMode="tel" maxLength={30} placeholder="0812-3456-7890" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />}
              </Field>
              <Field label="Telepon lain" error={err("phone")} hint="Jika berbeda dari WhatsApp.">
                {(p) => <Input {...p} inputMode="tel" maxLength={30} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
              </Field>
              <Field label="Email" error={err("email")}>
                {(p) => <Input {...p} type="email" maxLength={150} value={form.email} onChange={(e) => set("email", e.target.value)} />}
              </Field>
              <Field label="Nama perusahaan" error={err("company_name")} hint="Isi jika customer mewakili perusahaan atau instansi.">
                {(p) => <Input {...p} maxLength={150} value={form.company_name} onChange={(e) => set("company_name", e.target.value)} />}
              </Field>
              <div className="sm:col-span-2">
                <Field label="Alamat" error={err("address")} hint="Alamat lokasi pekerjaan atau alamat penagihan.">
                  {(p) => <Textarea {...p} rows={3} maxLength={1000} value={form.address} onChange={(e) => set("address", e.target.value)} />}
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Catatan" error={err("notes")} hint="Kebutuhan, kondisi lokasi, atau hal penting dari percakapan.">
                  {(p) => <Textarea {...p} rows={4} maxLength={5000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
                </Field>
              </div>
            </div>
          </Card>
        </fieldset>

        <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
          <fieldset disabled={readOnly} className="space-y-5">
            <Card>
              <CardHeader title="Status" />
              <div className="space-y-4 p-5">
                <Field label="Status customer" error={err("status")} hint={CUSTOMER_STATUS[form.status].hint}>
                  {(p) => (
                    <Select {...p} value={form.status} onChange={(e) => set("status", e.target.value as CustomerStatus)}>
                      {(Object.keys(CUSTOMER_STATUS) as CustomerStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {CUSTOMER_STATUS[s].label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                {customer?.converted_at && <p className="text-xs text-ink-muted">Menjadi customer sejak {formatDate(customer.converted_at)}.</p>}
              </div>
            </Card>

            <Card>
              <CardHeader title="Asal customer" />
              <div className="space-y-4 p-5">
                <Field label="Sumber lead" error={err("lead_source_id")} hint="Dari mana pertama kali mengenal usaha Anda.">
                  {(p) => (
                    <Select {...p} value={form.lead_source_id} onChange={(e) => set("lead_source_id", e.target.value)}>
                      <option value="">Belum diketahui</option>
                      {sourceOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Keterangan sumber" error={err("lead_source_detail")} hint="Contoh: nama yang mereferensikan, atau iklan yang dilihat.">
                  {(p) => <Input {...p} maxLength={255} value={form.lead_source_detail} onChange={(e) => set("lead_source_detail", e.target.value)} />}
                </Field>
                <Field label="Menghubungi lewat" error={err("contact_channel")}>
                  {(p) => (
                    <Select {...p} value={form.contact_channel} onChange={(e) => set("contact_channel", e.target.value as Form["contact_channel"])}>
                      <option value="">Belum diketahui</option>
                      {(Object.keys(CONTACT_CHANNELS) as ContactChannel[]).map((c) => (
                        <option key={c} value={c}>
                          {CONTACT_CHANNELS[c]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            </Card>
          </fieldset>

          {!readOnly && (
            <Button type="submit" className="w-full" loading={save.isPending}>
              {customer ? "Simpan perubahan" : "Tambah customer"}
            </Button>
          )}

          {customer && <History customer={customer} />}
        </div>
      </div>
    </form>
  );
}

function History({ customer }: { customer: Customer }) {
  const { can, hasModule } = useSession();
  const showQuotations = hasModule("quotations") && can("quotations.view");
  const showProjects = hasModule("projects") && can("projects.view");
  if (!showQuotations && !showProjects) return null;

  return (
    <Card>
      <CardHeader
        title="Riwayat"
        actions={
          showQuotations &&
          can("quotations.create") && (
            <ButtonLink href={`/quotations/new?customer=${customer.id}`} variant="secondary" size="sm">
              <Icon name="plus" />
              Penawaran
            </ButtonLink>
          )
        }
      />
      <div className="divide-y divide-line">
        {showQuotations && (
          <HistoryList
            title={`Penawaran (${customer.quotations_count ?? 0})`}
            empty="Belum ada penawaran."
            items={(customer.quotations ?? []).map((q) => ({
              href: `/quotations/${q.id}`,
              title: q.title,
              meta: `${q.quotation_number} · ${formatRupiah(q.total)}`,
              badge: <QuotationStatusBadge status={q.display_status} />,
            }))}
          />
        )}
        {showProjects && (
          <HistoryList
            title={`Proyek (${customer.projects_count ?? 0})`}
            empty="Belum ada proyek."
            items={(customer.projects ?? []).map((p) => ({
              href: `/projects/${p.id}`,
              title: p.name,
              meta: `${p.project_number} · ${formatRupiah(p.contract_value)}`,
              badge: <ProjectStatusBadge status={p.status} />,
            }))}
          />
        )}
      </div>
    </Card>
  );
}

function HistoryList({ title, empty, items }: { title: string; empty: string; items: { href: string; title: string; meta: string; badge: React.ReactNode }[] }) {
  return (
    <div className="px-5 py-4">
      <h3 className="mb-2 text-xs font-medium text-ink-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-ink-faint">{empty}</p>
      ) : (
        <ul className="-mx-2 space-y-0.5">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex items-center gap-3 rounded-[var(--radius-control)] px-2 py-1.5 hover:bg-panel">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                  <p className="truncate text-xs text-ink-muted tabular-nums">{item.meta}</p>
                </div>
                {item.badge}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
