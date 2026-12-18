"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { PAYMENT_METHODS, useInvoice } from "@/features/finance/api";
import { RecordPaymentDialog } from "@/features/finance/payment-dialog";
import { InvoiceStatusBadge } from "@/features/finance/status";
import { formatRupiah, useCustomer, useProject, useProjects, whatsappUrl } from "@/features/sales/api";
import { ConfirmDialog } from "@/features/sales/confirm";
import { CustomerPicker } from "@/features/sales/customer-picker";
import {
  DocumentLines,
  EditorSkeleton,
  ItemsEditor,
  itemsPayload,
  newRow,
  PricingCard,
  pricingFrom,
  pricingPayload,
  rowsFromItems,
  TimelineItem,
  TotalRow,
  type ItemRow,
  type Pricing,
} from "@/features/sales/document";
import { previewTotals } from "@/features/sales/totals";
import { ApiError, downloadFile } from "@/lib/api";
import { errorMessage, formatDate, isoDate } from "@/lib/format";
import { useSession, useTenantApi } from "@/lib/session";
import type { Customer, Invoice, Payment, Project } from "@/lib/types";

/**
 * /invoices/new (opsional ?project=ID atau ?customer=ID) untuk membuat,
 * /invoices/{id} untuk melihat atau mengubah draf.
 */
export default function InvoicePage() {
  return (
    <RequirePermission permission="invoices.view">
      <Suspense fallback={<EditorSkeleton />}>
        <InvoiceLoader />
      </Suspense>
    </RequirePermission>
  );
}

function InvoiceLoader() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const { can } = useSession();
  const isNew = params.id === "new";
  const projectId = isNew && search.get("project") ? Number(search.get("project")) : null;
  const customerId = isNew && !projectId && search.get("customer") ? Number(search.get("customer")) : null;

  const invoice = useInvoice(isNew ? null : Number(params.id));
  const presetProject = useProject(projectId);
  const presetCustomer = useCustomer(customerId);

  if ((!isNew && invoice.isPending) || (projectId !== null && presetProject.isPending) || (customerId !== null && presetCustomer.isPending))
    return <EditorSkeleton />;
  if (invoice.isError) return <Alert tone="danger">{errorMessage(invoice.error)}</Alert>;

  if (isNew) return <InvoiceForm invoice={null} presetProject={presetProject.data ?? null} presetCustomer={presetCustomer.data ?? null} />;

  const data = invoice.data!;
  return data.status === "draft" && can("invoices.update") ? <InvoiceForm key={data.id} invoice={data} /> : <InvoiceDocument invoice={data} />;
}

/* -------------------------------------------------------------------------- */
/* Form draf                                                                  */
/* -------------------------------------------------------------------------- */

type Form = Pricing & {
  customer: (Pick<Customer, "id" | "customer_number" | "name"> & Partial<Customer>) | null;
  project_id: number | null;
  title: string;
  invoice_date: string;
  due_date: string;
  items: ItemRow[];
  notes: string;
  terms: string;
};

const DAY = 86400000;

/** Draf baru dari proyek: satu item senilai sisa yang belum ditagih. */
function initialForm(invoice: Invoice | null, project: Project | null, customer: Customer | null): Form {
  const today = new Date();
  const remaining = project ? Number(project.finance?.uninvoiced ?? project.contract_value) : 0;
  const termin = (project?.finance?.invoices_count ?? 0) + 1;

  return {
    customer: invoice?.customer ?? project?.customer ?? customer,
    project_id: invoice ? invoice.project_id : (project?.id ?? null),
    title: invoice?.title ?? (project ? `Termin ${termin} · ${project.name}` : ""),
    invoice_date: invoice?.invoice_date ?? isoDate(today),
    due_date: invoice ? (invoice.due_date ?? "") : isoDate(new Date(today.getTime() + 14 * DAY)),
    items: invoice
      ? rowsFromItems(invoice.items)
      : project
        ? [newRow({ description: project.name, quantity: "1", unit: "lot", unit_price: remaining > 0 ? String(remaining) : "" })]
        : [newRow()],
    ...pricingFrom(invoice),
    tax_enabled: invoice ? invoice.tax_rate != null : false,
    notes: invoice?.notes ?? "",
    terms: invoice?.terms ?? "",
  };
}

function InvoiceForm({
  invoice,
  presetProject = null,
  presetCustomer = null,
}: {
  invoice: Invoice | null;
  presetProject?: Project | null;
  presetCustomer?: Customer | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const api = useTenantApi();
  const { can } = useSession();
  const [issuing, setIssuing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [form, setForm] = useState<Form>(() => initialForm(invoice, presetProject, presetCustomer));
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setItem = (key: string, patch: Partial<ItemRow>) =>
    setForm((f) => ({ ...f, items: f.items.map((row) => (row.key === key ? { ...row, ...patch } : row)) }));
  const moveItem = (index: number, delta: number) =>
    setForm((f) => {
      const items = [...f.items];
      [items[index], items[index + delta]] = [items[index + delta], items[index]];
      return { ...f, items };
    });

  const projects = useProjects({ customerId: form.customer?.id, perPage: 100 }, !!form.customer && can("projects.view"));
  const projectOptions = (projects.data?.data ?? []).filter((project) => project.status !== "cancelled" || project.id === form.project_id);
  const project = projectOptions.find((p) => p.id === form.project_id) ?? (presetProject?.id === form.project_id ? presetProject : invoice?.project) ?? null;
  const finance = useProject(form.project_id).data?.finance;

  const totals = previewTotals(form.items, form.discount_type, form.discount_value || "0", form.tax_enabled ? form.tax_rate || "0" : null);

  const save = useTenantMutation((api, f: Form) => {
    const body = {
      customer_id: f.customer?.id ?? null,
      project_id: f.project_id,
      title: f.title.trim(),
      invoice_date: f.invoice_date,
      due_date: f.due_date || null,
      ...pricingPayload(f),
      notes: f.notes.trim() || null,
      terms: f.terms.trim() || null,
      items: itemsPayload(f.items),
    };
    return invoice
      ? api.fetch<{ data: Invoice }>(`/backoffice/invoices/${invoice.id}`, { method: "PUT", body })
      : api.fetch<{ data: Invoice }>("/backoffice/invoices", { method: "POST", body });
  });
  const issue = useTenantMutation((api, id: number) => api.fetch<{ data: Invoice }>(`/backoffice/invoices/${id}/issue`, { method: "POST" }));
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/invoices/${id}`, { method: "DELETE" }));

  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  function submit(after?: (saved: Invoice) => void) {
    save.mutate(form, {
      onSuccess: (result) => {
        if (after) return after(result.data);
        toast.success(invoice ? "Draf invoice disimpan" : "Invoice dibuat", `${result.data.invoice_number} · ${formatRupiah(result.data.total)}`);
        if (!invoice) router.replace(`/invoices/${result.data.id}`);
      },
      onError: (e) =>
        toast.error("Invoice belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
    });
  }

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <PageHeader
          title={invoice ? invoice.invoice_number : "Buat invoice"}
          backHref="/invoices"
          badge={invoice && <InvoiceStatusBadge status="draft" />}
          actions={
            invoice && (
              <Button
                variant="secondary"
                onClick={() =>
                  downloadFile(`/backoffice/invoices/${invoice.id}/pdf`, `${invoice.invoice_number}.pdf`, api.tenantId).catch((e) =>
                    toast.error("PDF gagal diunduh", errorMessage(e)),
                  )
                }
              >
                <Icon name="download" />
                Unduh PDF
              </Button>
            )
          }
        />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-5">
            <Card>
              <CardHeader title="Ditagihkan ke" icon="user" />
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <CustomerPicker
                    value={form.customer}
                    onChange={(c) => setForm((f) => ({ ...f, customer: c, project_id: null }))}
                    error={err("customer_id")}
                    canCreate={can("customers.create")}
                  />
                </div>
                {can("projects.view") && (
                  <div className="sm:col-span-2">
                    <Field
                      label="Proyek"
                      error={err("project_id")}
                      hint={
                        project && finance
                          ? `Nilai kontrak ${formatRupiah(project.contract_value)} · sudah ditagih ${formatRupiah(finance.invoiced)} · belum ditagih ${formatRupiah(finance.uninvoiced)}`
                          : "Opsional. Pilih bila invoice ini termin dari sebuah proyek."
                      }
                    >
                      {(p) => (
                        <Select
                          {...p}
                          disabled={!form.customer}
                          value={form.project_id ?? ""}
                          onChange={(e) => set("project_id", e.target.value ? Number(e.target.value) : null)}
                        >
                          <option value="">{form.customer ? "Tanpa proyek" : "Pilih customer dulu"}</option>
                          {projectOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.project_number} · {p.name}
                            </option>
                          ))}
                          {project && !projectOptions.some((p) => p.id === project.id) && (
                            <option value={project.id}>
                              {project.project_number} · {project.name}
                            </option>
                          )}
                        </Select>
                      )}
                    </Field>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <Field label="Perihal" error={err("title")} hint="Contoh: Termin 1 (DP 50%) pengeboran sumur.">
                    {(p) => <Input {...p} required maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} />}
                  </Field>
                </div>
                <Field label="Tanggal invoice" error={err("invoice_date")}>
                  {(p) => <Input {...p} type="date" required value={form.invoice_date} onChange={(e) => set("invoice_date", e.target.value)} />}
                </Field>
                <Field label="Jatuh tempo" error={err("due_date")} hint="Kosongkan bila tidak ada batas bayar.">
                  {(p) => <Input {...p} type="date" min={form.invoice_date} value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />}
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Item tagihan" icon="list" description="Jumlah × harga satuan. Total dihitung otomatis." />
              <ItemsEditor
                items={form.items}
                lines={totals.lines}
                errorFor={(index, field) => err(`items.${index}.${field}`)}
                onChange={setItem}
                onMove={moveItem}
                onRemove={(key) =>
                  set(
                    "items",
                    form.items.filter((row) => row.key !== key),
                  )
                }
              />
              <div className="border-t border-line px-5 py-3">
                <Button variant="secondary" size="sm" onClick={() => set("items", [...form.items, newRow()])} disabled={form.items.length >= 100}>
                  <Icon name="plus" />
                  Tambah item
                </Button>
                {err("items") && <p className="mt-2 text-xs text-danger-600">{err("items")}</p>}
              </div>
            </Card>

            <Card>
              <CardHeader title="Keterangan untuk customer" />
              <div className="space-y-4 p-5">
                <Field label="Cara pembayaran" error={err("terms")} hint="Contoh: Transfer ke BCA 123-456-7890 a.n. Emod Bor. Tampil di PDF.">
                  {(p) => <Textarea {...p} rows={3} maxLength={5000} value={form.terms} onChange={(e) => set("terms", e.target.value)} />}
                </Field>
                <Field label="Catatan" error={err("notes")}>
                  {(p) => <Textarea {...p} rows={2} maxLength={5000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
                </Field>
              </div>
            </Card>
          </div>

          <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
            <PricingCard value={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} totals={totals} errorFor={err} />

            <div className="space-y-2">
              <Button type="submit" className="w-full" loading={save.isPending && !issuing}>
                {invoice ? "Simpan draf" : "Simpan sebagai draf"}
              </Button>
              {invoice && can("invoices.issue") && (
                <Button variant="secondary" className="w-full" onClick={() => setIssuing(true)}>
                  <Icon name="send" />
                  Terbitkan invoice
                </Button>
              )}
              {invoice && can("invoices.delete") && (
                <Button variant="dangerGhost" className="w-full" onClick={() => setRemoving(true)}>
                  Hapus draf
                </Button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Draf belum dihitung sebagai tagihan. Setelah diterbitkan, isinya terkunci dan pembayaran bisa dicatat.
            </p>
          </div>
        </div>
      </form>

      {invoice && (
        <ConfirmDialog
          open={issuing}
          title="Terbitkan invoice?"
          description={`Simpan perubahan terakhir, lalu kunci invoice ini senilai ${formatRupiah(totals.total)}. Setelah itu pembayaran bisa dicatat.`}
          confirmLabel="Simpan dan terbitkan"
          loading={save.isPending || issue.isPending}
          onClose={() => setIssuing(false)}
          onConfirm={() =>
            submit((saved) =>
              issue.mutate(saved.id, {
                onSuccess: () => {
                  toast.success("Invoice diterbitkan", "Unduh PDF-nya lalu kirim ke customer.");
                  setIssuing(false);
                },
                onError: (e) => toast.error("Invoice belum diterbitkan", errorMessage(e)),
              }),
            )
          }
        >
          <p className="text-sm text-ink-muted">Salah nominal setelah terbit? Batalkan invoice lalu buat yang baru.</p>
        </ConfirmDialog>
      )}

      {invoice && (
        <ConfirmDialog
          open={removing}
          title="Hapus draf invoice?"
          description={`${invoice.invoice_number} · ${invoice.title}`}
          confirmLabel="Hapus draf"
          tone="danger"
          loading={remove.isPending}
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            remove.mutate(invoice.id, {
              onSuccess: () => {
                toast.success("Draf invoice dihapus");
                router.replace("/invoices");
              },
              onError: (e) => toast.error("Draf gagal dihapus", errorMessage(e)),
            })
          }
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Tampilan dokumen (terbit / lunas / batal)                                  */
/* -------------------------------------------------------------------------- */

function InvoiceDocument({ invoice }: { invoice: Invoice }) {
  const toast = useToast();
  const api = useTenantApi();
  const { can } = useSession();
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [removingPayment, setRemovingPayment] = useState<Payment | null>(null);

  const cancel = useTenantMutation((api, reason: string) =>
    api.fetch<{ data: Invoice }>(`/backoffice/invoices/${invoice.id}/cancel`, { method: "POST", body: { reason: reason.trim() || null } }),
  );
  const removePayment = useTenantMutation((api, id: number) => api.fetch(`/backoffice/payments/${id}`, { method: "DELETE" }));

  const customer = invoice.customer;
  const payable = invoice.status === "issued" || invoice.status === "partial";
  const paidPercent = Number(invoice.total) > 0 ? Math.min(100, (Number(invoice.paid_amount) / Number(invoice.total)) * 100) : 0;
  const payments = invoice.payments ?? [];
  const wa = whatsappUrl(
    customer?.whatsapp,
    `Halo ${customer?.name}, berikut invoice ${invoice.invoice_number} untuk ${invoice.title}. Sisa tagihan ${formatRupiah(invoice.balance)}${
      invoice.due_date ? `, jatuh tempo ${formatDate(invoice.due_date)}` : ""
    }. Terima kasih.`,
  );

  return (
    <>
      <PageHeader
        title={invoice.invoice_number}
        backHref="/invoices"
        badge={<InvoiceStatusBadge status={invoice.display_status} />}
        actions={
          <Button
            variant="secondary"
            onClick={() =>
              downloadFile(`/backoffice/invoices/${invoice.id}/pdf`, `${invoice.invoice_number}.pdf`, api.tenantId).catch((e) =>
                toast.error("PDF gagal diunduh", errorMessage(e)),
              )
            }
          >
            <Icon name="download" />
            Unduh PDF
          </Button>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Card>
            <div className="grid gap-5 border-b border-line p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-ink-muted">Ditagihkan ke</p>
                <p className="mt-1 font-medium text-ink">
                  {customer ? (
                    <Link href={`/customers/${customer.id}`} className="hover:underline">
                      {customer.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </p>
                {customer?.company_name && <p className="text-sm text-ink-muted">{customer.company_name}</p>}
                {customer?.address && <p className="text-sm whitespace-pre-line text-ink-muted">{customer.address}</p>}
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-xs font-medium text-ink-muted">Perihal</p>
                <p className="font-medium text-ink">{invoice.title}</p>
                {invoice.project && (
                  <p>
                    <Link href={`/projects/${invoice.project.id}`} className="text-ink-muted hover:text-ink hover:underline">
                      Proyek {invoice.project.project_number} · {invoice.project.name}
                    </Link>
                  </p>
                )}
                <p className="text-ink-muted">
                  {formatDate(invoice.invoice_date)}
                  {invoice.due_date && ` · jatuh tempo ${formatDate(invoice.due_date)}`}
                </p>
              </div>
            </div>

            <DocumentLines document={invoice}>
              {Number(invoice.paid_amount) > 0 && (
                <>
                  <TotalRow label="Sudah dibayar" value={`-${formatRupiah(invoice.paid_amount)}`} />
                  <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
                    <dt className="font-medium text-ink">Sisa tagihan</dt>
                    <dd className="font-semibold text-ink">{formatRupiah(invoice.balance)}</dd>
                  </div>
                </>
              )}
            </DocumentLines>

            {(invoice.terms || invoice.notes) && (
              <div className="space-y-4 border-t border-line p-5 text-sm">
                {invoice.terms && (
                  <div>
                    <p className="text-xs font-medium text-ink-muted">Cara pembayaran</p>
                    <p className="mt-1 whitespace-pre-line text-ink">{invoice.terms}</p>
                  </div>
                )}
                {invoice.notes && (
                  <div>
                    <p className="text-xs font-medium text-ink-muted">Catatan</p>
                    <p className="mt-1 whitespace-pre-line text-ink">{invoice.notes}</p>
                  </div>
                )}
              </div>
            )}
          </Card>

          {invoice.status !== "cancelled" && (
            <Card>
              <CardHeader
                title="Pembayaran"
                icon="arrowDownLeft"
                description={payments.length ? `${payments.length} kali, total ${formatRupiah(invoice.paid_amount)}` : undefined}
              />
              {payments.length === 0 ? (
                <p className="px-5 py-6 text-sm text-ink-muted">Belum ada pembayaran untuk invoice ini.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {payments.map((payment) => (
                    <li key={payment.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink tabular-nums">{formatRupiah(payment.amount)}</p>
                        <p className="text-xs text-ink-muted">
                          {formatDate(payment.payment_date)} · {PAYMENT_METHODS[payment.method]} ke {payment.cash_account?.name}
                          {payment.reference && ` · ref ${payment.reference}`}
                        </p>
                      </div>
                      <span className="text-xs text-ink-faint tabular-nums">{payment.payment_number}</span>
                      <div className="flex items-center">
                        {payment.proof && <IconButton icon="paperclip" label="Lihat bukti bayar" href={payment.proof.url} />}
                        {can("payments.delete") && (
                          <IconButton icon="trash" tone="danger" label="Hapus pembayaran" onClick={() => setRemovingPayment(payment)} />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
          {invoice.status === "cancelled" ? (
            <Alert tone="warning">Invoice ini dibatalkan{invoice.cancel_reason ? `: ${invoice.cancel_reason}` : "."} Tidak dihitung sebagai tagihan.</Alert>
          ) : (
            <Card>
              <div className="space-y-3 p-5">
                <div>
                  <p className="text-xs font-medium text-ink-muted">{invoice.status === "paid" ? "Lunas" : "Sisa tagihan"}</p>
                  <p className="mt-0.5 text-2xl font-semibold text-ink tabular-nums">
                    {formatRupiah(invoice.status === "paid" ? invoice.total : invoice.balance)}
                  </p>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-panel"
                  role="progressbar"
                  aria-label="Sudah dibayar"
                  aria-valuenow={Math.round(paidPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full rounded-full bg-success-600" style={{ width: `${paidPercent}%` }} />
                </div>
                <p className="text-xs text-ink-muted tabular-nums">
                  Dibayar {formatRupiah(invoice.paid_amount)} dari {formatRupiah(invoice.total)}
                </p>
                {invoice.display_status === "overdue" && (
                  <p className="text-sm font-medium text-danger-600">Sudah lewat jatuh tempo {formatDate(invoice.due_date)}.</p>
                )}
                {payable && can("payments.create") && (
                  <Button className="w-full" onClick={() => setPaying(true)}>
                    <Icon name="plus" />
                    Catat pembayaran
                  </Button>
                )}
                {wa && payable && (
                  <ButtonLink href={wa} variant="secondary" className="w-full">
                    <Icon name="messageCircle" />
                    Ingatkan lewat WhatsApp
                  </ButtonLink>
                )}
                {payable && Number(invoice.paid_amount) === 0 && can("invoices.issue") && (
                  <Button variant="dangerGhost" className="w-full" onClick={() => setCancelling(true)}>
                    Batalkan invoice
                  </Button>
                )}
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Riwayat" />
            <ol className="space-y-3 p-5 text-sm">
              <TimelineItem label="Dibuat" at={invoice.created_at} />
              <TimelineItem label="Diterbitkan" at={invoice.issued_at} />
              {invoice.cancelled_at ? <TimelineItem label="Dibatalkan" at={invoice.cancelled_at} /> : <TimelineItem label="Lunas" at={invoice.paid_at} />}
            </ol>
          </Card>
        </div>
      </div>

      <RecordPaymentDialog invoice={invoice} open={paying} onClose={() => setPaying(false)} />

      <ConfirmDialog
        open={cancelling}
        title="Batalkan invoice?"
        description="Invoice tetap tersimpan sebagai riwayat, tetapi tidak dihitung sebagai tagihan. Buat invoice baru bila perlu mengoreksi."
        confirmLabel="Batalkan invoice"
        tone="danger"
        loading={cancel.isPending}
        onClose={() => setCancelling(false)}
        onConfirm={() =>
          cancel.mutate(reason, {
            onSuccess: () => {
              toast.success("Invoice dibatalkan");
              setCancelling(false);
            },
            onError: (e) => toast.error("Invoice gagal dibatalkan", errorMessage(e)),
          })
        }
      >
        <Field label="Alasan (opsional)">
          {(p) => <Input {...p} maxLength={255} placeholder="Contoh: salah nominal" value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={removingPayment !== null}
        title="Hapus pembayaran ini?"
        description={
          removingPayment
            ? `${removingPayment.payment_number} · ${formatRupiah(removingPayment.amount)} pada ${formatDate(removingPayment.payment_date)}`
            : undefined
        }
        confirmLabel="Hapus pembayaran"
        tone="danger"
        loading={removePayment.isPending}
        onClose={() => setRemovingPayment(null)}
        onConfirm={() =>
          removingPayment &&
          removePayment.mutate(removingPayment.id, {
            onSuccess: () => {
              toast.success("Pembayaran dihapus", "Sisa tagihan dihitung ulang.");
              setRemovingPayment(null);
            },
            onError: (e) => toast.error("Pembayaran gagal dihapus", errorMessage(e)),
          })
        }
      >
        <p className="text-sm text-ink-muted">Pakai ini hanya bila pembayaran salah catat. Status invoice akan kembali sesuai sisa tagihan.</p>
      </ConfirmDialog>
    </>
  );
}
