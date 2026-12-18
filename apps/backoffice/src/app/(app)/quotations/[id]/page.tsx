"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { formatQuantity, formatRupiah, useCustomer, useQuotation, whatsappUrl } from "@/features/sales/api";
import { ConfirmDialog } from "@/features/sales/confirm";
import { CustomerPicker } from "@/features/sales/customer-picker";
import { QuotationStatusBadge } from "@/features/sales/status";
import { previewTotals } from "@/features/sales/totals";
import { ApiError, downloadFile } from "@/lib/api";
import { errorMessage, formatDate, formatDateTime } from "@/lib/format";
import { useSession, useTenantApi } from "@/lib/session";
import type { Customer, DiscountType, Project, Quotation } from "@/lib/types";

/** /quotations/new (opsional ?customer=ID) untuk membuat, /quotations/{id} untuk melihat atau mengubah draf. */
export default function QuotationPage() {
  return (
    <RequirePermission permission="quotations.view">
      <Suspense fallback={<EditorSkeleton />}>
        <QuotationLoader />
      </Suspense>
    </RequirePermission>
  );
}

function EditorSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-7 w-64" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-[28rem] w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

function QuotationLoader() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const { can } = useSession();
  const isNew = params.id === "new";
  const presetCustomerId = isNew && search.get("customer") ? Number(search.get("customer")) : null;
  const quotation = useQuotation(isNew ? null : Number(params.id));
  const presetCustomer = useCustomer(presetCustomerId);

  if ((!isNew && quotation.isPending) || (presetCustomerId !== null && presetCustomer.isPending)) return <EditorSkeleton />;
  if (quotation.isError) return <Alert tone="danger">{errorMessage(quotation.error)}</Alert>;

  if (isNew) return <QuotationForm quotation={null} presetCustomer={presetCustomer.data ?? null} />;

  const data = quotation.data!;
  return data.status === "draft" && can("quotations.update") ? <QuotationForm key={data.id} quotation={data} /> : <QuotationDocument quotation={data} />;
}

/* -------------------------------------------------------------------------- */
/* Form draf                                                                  */
/* -------------------------------------------------------------------------- */

type ItemRow = { key: string; description: string; quantity: string; unit: string; unit_price: string };

type Form = {
  customer: (Pick<Customer, "id" | "customer_number" | "name"> & Partial<Customer>) | null;
  title: string;
  quotation_date: string;
  valid_until: string;
  items: ItemRow[];
  discount_type: DiscountType;
  discount_value: string;
  tax_enabled: boolean;
  tax_rate: string;
  notes: string;
  terms: string;
};

const UNITS = ["meter", "titik", "unit", "set", "paket", "hari", "lot", "jam"];
const isoDate = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const plain = (value: string) => String(Number(value));
let rowCounter = 0;
const newRow = (row: Partial<ItemRow> = {}): ItemRow => ({ key: `row-${++rowCounter}`, description: "", quantity: "1", unit: "", unit_price: "", ...row });

function QuotationForm({ quotation, presetCustomer = null }: { quotation: Quotation | null; presetCustomer?: Customer | null }) {
  const router = useRouter();
  const toast = useToast();
  const api = useTenantApi();
  const { can } = useSession();
  const [sending, setSending] = useState(false);
  const [removing, setRemoving] = useState(false);

  const today = new Date();
  const [form, setForm] = useState<Form>(() => ({
    customer: quotation?.customer ?? presetCustomer,
    title: quotation?.title ?? "",
    quotation_date: quotation?.quotation_date ?? isoDate(today),
    valid_until: quotation ? (quotation.valid_until ?? "") : isoDate(new Date(today.getTime() + 14 * 86400000)),
    items: quotation?.items?.length
      ? quotation.items.map((item) =>
          newRow({ description: item.description, quantity: plain(item.quantity), unit: item.unit ?? "", unit_price: plain(item.unit_price) }),
        )
      : [newRow()],
    discount_type: quotation?.discount_type ?? "amount",
    discount_value: quotation && Number(quotation.discount_value) > 0 ? plain(quotation.discount_value) : "",
    tax_enabled: quotation?.tax_rate != null,
    tax_rate: quotation?.tax_rate != null ? plain(quotation.tax_rate) : "11",
    notes: quotation?.notes ?? "",
    terms: quotation?.terms ?? "",
  }));
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setItem = (key: string, patch: Partial<ItemRow>) =>
    setForm((f) => ({ ...f, items: f.items.map((row) => (row.key === key ? { ...row, ...patch } : row)) }));
  const moveItem = (index: number, delta: number) =>
    setForm((f) => {
      const items = [...f.items];
      [items[index], items[index + delta]] = [items[index + delta], items[index]];
      return { ...f, items };
    });

  const totals = previewTotals(form.items, form.discount_type, form.discount_value || "0", form.tax_enabled ? form.tax_rate || "0" : null);

  const save = useTenantMutation((api, f: Form) => {
    const body = {
      customer_id: f.customer?.id ?? null,
      title: f.title.trim(),
      quotation_date: f.quotation_date,
      valid_until: f.valid_until || null,
      discount_type: f.discount_type,
      discount_value: f.discount_value.trim() || 0,
      tax_rate: f.tax_enabled ? f.tax_rate.trim() || 0 : null,
      notes: f.notes.trim() || null,
      terms: f.terms.trim() || null,
      items: f.items.map((row) => ({
        description: row.description.trim(),
        quantity: row.quantity,
        unit: row.unit.trim() || null,
        unit_price: row.unit_price || 0,
      })),
    };
    return quotation
      ? api.fetch<{ data: Quotation }>(`/backoffice/quotations/${quotation.id}`, { method: "PUT", body })
      : api.fetch<{ data: Quotation }>("/backoffice/quotations", { method: "POST", body });
  });
  const send = useTenantMutation((api, id: number) => api.fetch<{ data: Quotation }>(`/backoffice/quotations/${id}/send`, { method: "POST" }));
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/quotations/${id}`, { method: "DELETE" }));

  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  function submit(after?: (saved: Quotation) => void) {
    save.mutate(form, {
      onSuccess: (result) => {
        if (after) return after(result.data);
        toast.success(quotation ? "Draf penawaran disimpan" : "Penawaran dibuat", `${result.data.quotation_number} · ${formatRupiah(result.data.total)}`);
        if (!quotation) router.replace(`/quotations/${result.data.id}`);
      },
      onError: (e) =>
        toast.error("Penawaran belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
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
          title={quotation ? quotation.quotation_number : "Buat penawaran"}
          backHref="/quotations"
          badge={quotation && <QuotationStatusBadge status="draft" />}
          actions={
            quotation && (
              <Button
                variant="secondary"
                onClick={() =>
                  downloadFile(`/backoffice/quotations/${quotation.id}/pdf`, `${quotation.quotation_number}.pdf`, api.tenantId).catch((e) =>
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
              <CardHeader title="Untuk siapa" icon="user" />
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <CustomerPicker value={form.customer} onChange={(c) => set("customer", c)} error={err("customer_id")} canCreate={can("customers.create")} />
                </div>
                <div className="sm:col-span-2">
                  <Field label="Perihal" error={err("title")} hint="Judul singkat pekerjaan, tampil di PDF.">
                    {(p) => (
                      <Input
                        {...p}
                        required
                        maxLength={200}
                        placeholder="Pengeboran sumur 80 meter"
                        value={form.title}
                        onChange={(e) => set("title", e.target.value)}
                      />
                    )}
                  </Field>
                </div>
                <Field label="Tanggal penawaran" error={err("quotation_date")}>
                  {(p) => <Input {...p} type="date" required value={form.quotation_date} onChange={(e) => set("quotation_date", e.target.value)} />}
                </Field>
                <Field label="Berlaku sampai" error={err("valid_until")} hint="Kosongkan jika tidak ada batas.">
                  {(p) => <Input {...p} type="date" min={form.quotation_date} value={form.valid_until} onChange={(e) => set("valid_until", e.target.value)} />}
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Item pekerjaan" icon="list" description="Jumlah × harga satuan. Total dihitung otomatis." />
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
              <CardHeader title="Catatan untuk customer" />
              <div className="space-y-4 p-5">
                <Field label="Catatan" error={err("notes")} hint="Contoh: harga sudah termasuk pipa casing 4 inci.">
                  {(p) => <Textarea {...p} rows={3} maxLength={5000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
                </Field>
                <Field label="Syarat dan ketentuan" error={err("terms")} hint="Contoh: DP 50% sebelum pengerjaan, pelunasan setelah air keluar.">
                  {(p) => <Textarea {...p} rows={4} maxLength={5000} value={form.terms} onChange={(e) => set("terms", e.target.value)} />}
                </Field>
              </div>
            </Card>
          </div>

          <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
            <Card>
              <CardHeader title="Total" />
              <div className="space-y-4 p-5">
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-ink">Diskon</span>
                  <div className="flex gap-2">
                    <div className="w-24 shrink-0">
                      <Select aria-label="Jenis diskon" value={form.discount_type} onChange={(e) => set("discount_type", e.target.value as DiscountType)}>
                        <option value="amount">Rp</option>
                        <option value="percent">%</option>
                      </Select>
                    </div>
                    <div className="min-w-0 flex-1">
                      <Input
                        aria-label="Nilai diskon"
                        aria-invalid={!!err("discount_value")}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={form.discount_type === "percent" ? 100 : undefined}
                        step="any"
                        placeholder="0"
                        value={form.discount_value}
                        onChange={(e) => set("discount_value", e.target.value)}
                      />
                    </div>
                  </div>
                  {err("discount_value") && <p className="text-xs text-danger-600">{err("discount_value")}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--color-brand-500)]"
                      checked={form.tax_enabled}
                      onChange={(e) => set("tax_enabled", e.target.checked)}
                    />
                    Kenakan pajak
                  </label>
                  {form.tax_enabled && (
                    <div className="flex items-center gap-2">
                      <div className="w-24">
                        <Input
                          aria-label="Tarif pajak (persen)"
                          aria-invalid={!!err("tax_rate")}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="any"
                          value={form.tax_rate}
                          onChange={(e) => set("tax_rate", e.target.value)}
                        />
                      </div>
                      <span className="text-sm text-ink-muted">%, dihitung setelah diskon</span>
                    </div>
                  )}
                  {err("tax_rate") && <p className="text-xs text-danger-600">{err("tax_rate")}</p>}
                </div>

                <dl className="space-y-1.5 border-t border-line pt-4 text-sm tabular-nums">
                  <TotalRow label="Subtotal" value={formatRupiah(totals.subtotal)} />
                  {totals.discount > 0 && <TotalRow label="Diskon" value={`-${formatRupiah(totals.discount)}`} />}
                  {form.tax_enabled && <TotalRow label={`Pajak ${form.tax_rate || 0}%`} value={formatRupiah(totals.tax)} />}
                  <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
                    <dt className="font-medium text-ink">Total</dt>
                    <dd className="text-lg font-semibold text-ink">{formatRupiah(totals.total)}</dd>
                  </div>
                </dl>
              </div>
            </Card>

            <div className="space-y-2">
              <Button type="submit" className="w-full" loading={save.isPending && !sending}>
                {quotation ? "Simpan draf" : "Simpan sebagai draf"}
              </Button>
              {quotation && (
                <Button variant="secondary" className="w-full" onClick={() => setSending(true)}>
                  <Icon name="send" />
                  Tandai sudah dikirim
                </Button>
              )}
              {quotation && can("quotations.delete") && (
                <Button variant="dangerGhost" className="w-full" onClick={() => setRemoving(true)}>
                  Hapus draf
                </Button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Selama masih draf, penawaran bisa diubah kapan saja. Setelah ditandai terkirim, isinya terkunci.
            </p>
          </div>
        </div>
      </form>

      {quotation && (
        <ConfirmDialog
          open={sending}
          title="Tandai penawaran sudah dikirim?"
          description="Simpan perubahan terakhir lalu kunci penawaran ini. Setelah itu Anda bisa mencatat jawaban customer: disetujui atau ditolak."
          confirmLabel="Simpan dan tandai terkirim"
          loading={save.isPending || send.isPending}
          onClose={() => setSending(false)}
          onConfirm={() =>
            submit((saved) =>
              send.mutate(saved.id, {
                onSuccess: () => {
                  toast.success("Penawaran ditandai terkirim", "Kirim PDF-nya ke customer lewat WhatsApp atau email.");
                  setSending(false);
                },
                onError: (e) => toast.error("Gagal menandai terkirim", errorMessage(e)),
              }),
            )
          }
        >
          <p className="text-sm text-ink-muted">Perlu mengubah isinya nanti? Gunakan Duplikat untuk membuat draf baru.</p>
        </ConfirmDialog>
      )}

      {quotation && (
        <ConfirmDialog
          open={removing}
          title="Hapus draf penawaran?"
          description={`${quotation.quotation_number} · ${quotation.title}`}
          confirmLabel="Hapus draf"
          tone="danger"
          loading={remove.isPending}
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            remove.mutate(quotation.id, {
              onSuccess: () => {
                toast.success("Draf penawaran dihapus");
                router.replace("/quotations");
              },
              onError: (e) => toast.error("Draf gagal dihapus", errorMessage(e)),
            })
          }
        />
      )}
    </>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{value}</dd>
    </div>
  );
}

function ItemsEditor({
  items,
  lines,
  errorFor,
  onChange,
  onMove,
  onRemove,
}: {
  items: ItemRow[];
  lines: number[];
  errorFor: (index: number, field: string) => string | undefined;
  onChange: (key: string, patch: Partial<ItemRow>) => void;
  onMove: (index: number, delta: number) => void;
  onRemove: (key: string) => void;
}) {
  const listId = useId();
  const label = "mb-1 block text-xs text-ink-muted";
  return (
    <div>
      <datalist id={listId}>
        {UNITS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>
      <ol className="divide-y divide-line">
        {items.map((row, index) => {
          const fieldError = (field: string) => errorFor(index, field);
          const actions = (
            <>
              <IconButton icon="arrowUp" label="Pindah ke atas" disabled={index === 0} onClick={() => onMove(index, -1)} />
              <IconButton icon="arrowDown" label="Pindah ke bawah" disabled={index === items.length - 1} onClick={() => onMove(index, 1)} />
              <IconButton icon="trash" tone="danger" label="Hapus item" disabled={items.length === 1} onClick={() => onRemove(row.key)} />
            </>
          );
          const rowErrors = ["description", "quantity", "unit", "unit_price"].map(fieldError).filter(Boolean);
          return (
            <li key={row.key} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 px-5 py-4">
              <span className="pt-2 text-sm font-medium text-ink-muted tabular-nums">{index + 1}</span>
              <div className="min-w-0 space-y-2.5">
                <div className="flex items-start gap-1">
                  <Input
                    aria-label={`Uraian item ${index + 1}`}
                    aria-invalid={!!fieldError("description")}
                    className="flex-1"
                    maxLength={500}
                    placeholder="Uraian pekerjaan, contoh: Pengeboran sumur dalam"
                    value={row.description}
                    onChange={(e) => onChange(row.key, { description: e.target.value })}
                  />
                  <div className="hidden shrink-0 sm:flex">{actions}</div>
                </div>
                <div className="grid grid-cols-[minmax(0,4.5rem)_minmax(0,1fr)_minmax(0,1.4fr)] gap-2 sm:grid-cols-[6rem_8rem_10rem_minmax(0,1fr)] sm:items-end">
                  <label>
                    <span className={label}>Jumlah</span>
                    <Input
                      aria-label={`Jumlah item ${index + 1}`}
                      aria-invalid={!!fieldError("quantity")}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      className="text-right tabular-nums"
                      value={row.quantity}
                      onChange={(e) => onChange(row.key, { quantity: e.target.value })}
                    />
                  </label>
                  <label>
                    <span className={label}>Satuan</span>
                    <Input
                      aria-label={`Satuan item ${index + 1}`}
                      list={listId}
                      maxLength={30}
                      placeholder="meter"
                      value={row.unit}
                      onChange={(e) => onChange(row.key, { unit: e.target.value })}
                    />
                  </label>
                  <label>
                    <span className={label}>Harga satuan (Rp)</span>
                    <Input
                      aria-label={`Harga satuan item ${index + 1}`}
                      aria-invalid={!!fieldError("unit_price")}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      placeholder="0"
                      className="text-right tabular-nums"
                      value={row.unit_price}
                      onChange={(e) => onChange(row.key, { unit_price: e.target.value })}
                    />
                  </label>
                  <div className="col-span-3 flex items-center justify-between gap-2 sm:col-span-1 sm:block sm:pb-2">
                    <p className="text-sm sm:text-right">
                      <span className="mr-1.5 text-xs text-ink-muted sm:mr-0 sm:block">Subtotal</span>
                      <span className="font-medium text-ink tabular-nums">{formatRupiah(lines[index] ?? 0)}</span>
                    </p>
                    <div className="-mr-2 flex sm:hidden">{actions}</div>
                  </div>
                </div>
                {rowErrors.length > 0 && <p className="text-xs text-danger-600">{rowErrors.join(" ")}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tampilan dokumen (sudah dikirim / dijawab)                                 */
/* -------------------------------------------------------------------------- */

function QuotationDocument({ quotation }: { quotation: Quotation }) {
  const router = useRouter();
  const toast = useToast();
  const api = useTenantApi();
  const { can, hasModule } = useSession();
  const [confirming, setConfirming] = useState<null | "approve" | "reject" | "convert">(null);

  const action = useTenantMutation((api, name: "approve" | "reject") =>
    api.fetch<{ data: Quotation }>(`/backoffice/quotations/${quotation.id}/${name}`, { method: "POST" }),
  );
  const duplicate = useTenantMutation((api) => api.fetch<{ data: Quotation }>(`/backoffice/quotations/${quotation.id}/duplicate`, { method: "POST" }));
  const convert = useTenantMutation((api) => api.fetch<{ data: Project }>(`/backoffice/quotations/${quotation.id}/convert`, { method: "POST" }));

  const customer = quotation.customer;
  const awaiting = quotation.display_status === "sent";
  const canAnswer = awaiting && can("quotations.approve");
  const canConvert = quotation.status === "approved" && !quotation.project && hasModule("projects") && can("projects.create");
  const wa = whatsappUrl(
    customer?.whatsapp,
    `Halo ${customer?.name}, berikut penawaran ${quotation.quotation_number} untuk ${quotation.title} sebesar ${formatRupiah(quotation.total)}.`,
  );

  return (
    <>
      <PageHeader
        title={quotation.quotation_number}
        backHref="/quotations"
        badge={<QuotationStatusBadge status={quotation.display_status} />}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                downloadFile(`/backoffice/quotations/${quotation.id}/pdf`, `${quotation.quotation_number}.pdf`, api.tenantId).catch((e) =>
                  toast.error("PDF gagal diunduh", errorMessage(e)),
                )
              }
            >
              <Icon name="download" />
              Unduh PDF
            </Button>
            {can("quotations.create") && (
              <Button
                variant="secondary"
                loading={duplicate.isPending}
                onClick={() =>
                  duplicate.mutate(undefined, {
                    onSuccess: (result) => {
                      toast.success("Draf baru dibuat dari penawaran ini", result.data.quotation_number);
                      router.push(`/quotations/${result.data.id}`);
                    },
                    onError: (e) => toast.error("Gagal menduplikat", errorMessage(e)),
                  })
                }
              >
                <Icon name="copy" />
                Duplikat
              </Button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="min-w-0">
          <div className="grid gap-5 border-b border-line p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-ink-muted">Kepada</p>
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
              <p className="font-medium text-ink">{quotation.title}</p>
              <p className="text-ink-muted">
                {formatDate(quotation.quotation_date)}
                {quotation.valid_until && ` · berlaku s.d. ${formatDate(quotation.valid_until)}`}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-muted">
                  <th className="px-5 py-2 font-medium">No</th>
                  <th className="py-2 font-medium">Uraian</th>
                  <th className="py-2 text-right font-medium">Jumlah</th>
                  <th className="px-3 py-2 font-medium">Satuan</th>
                  <th className="py-2 text-right font-medium">Harga satuan</th>
                  <th className="px-5 py-2 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {quotation.items?.map((item, index) => (
                  <tr key={item.id ?? index}>
                    <td className="px-5 py-2.5 text-ink-muted">{index + 1}</td>
                    <td className="py-2.5 text-ink">{item.description}</td>
                    <td className="py-2.5 text-right text-ink">{formatQuantity(item.quantity)}</td>
                    <td className="px-3 py-2.5 text-ink-muted">{item.unit}</td>
                    <td className="py-2.5 text-right text-ink">{formatRupiah(item.unit_price)}</td>
                    <td className="px-5 py-2.5 text-right font-medium text-ink">{formatRupiah(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="ml-auto max-w-xs space-y-1.5 border-t border-line p-5 text-sm tabular-nums">
            <TotalRow label="Subtotal" value={formatRupiah(quotation.subtotal)} />
            {Number(quotation.discount_amount) > 0 && (
              <TotalRow
                label={quotation.discount_type === "percent" ? `Diskon ${formatQuantity(quotation.discount_value)}%` : "Diskon"}
                value={`-${formatRupiah(quotation.discount_amount)}`}
              />
            )}
            {quotation.tax_rate !== null && <TotalRow label={`Pajak ${formatQuantity(quotation.tax_rate)}%`} value={formatRupiah(quotation.tax_amount)} />}
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
              <dt className="font-medium text-ink">Total</dt>
              <dd className="text-lg font-semibold text-ink">{formatRupiah(quotation.total)}</dd>
            </div>
          </dl>

          {(quotation.notes || quotation.terms) && (
            <div className="space-y-4 border-t border-line p-5 text-sm">
              {quotation.notes && (
                <div>
                  <p className="text-xs font-medium text-ink-muted">Catatan</p>
                  <p className="mt-1 whitespace-pre-line text-ink">{quotation.notes}</p>
                </div>
              )}
              {quotation.terms && (
                <div>
                  <p className="text-xs font-medium text-ink-muted">Syarat dan ketentuan</p>
                  <p className="mt-1 whitespace-pre-line text-ink">{quotation.terms}</p>
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
          {quotation.display_status === "expired" && (
            <Alert tone="warning">Masa berlaku sudah lewat. Duplikat penawaran ini untuk membuat draf baru dengan tanggal baru.</Alert>
          )}

          {(canAnswer || canConvert || quotation.project || wa) && (
            <Card>
              <CardHeader title="Langkah berikutnya" />
              <div className="space-y-2 p-5">
                {canAnswer && (
                  <>
                    <Button className="w-full" onClick={() => setConfirming("approve")}>
                      <Icon name="checkCircle" />
                      Customer setuju
                    </Button>
                    <Button variant="secondary" className="w-full" onClick={() => setConfirming("reject")}>
                      <Icon name="xCircle" />
                      Customer menolak
                    </Button>
                  </>
                )}
                {canConvert && (
                  <Button className="w-full" onClick={() => setConfirming("convert")}>
                    <Icon name="tool" />
                    Jadikan proyek
                  </Button>
                )}
                {quotation.project && (
                  <ButtonLink href={`/projects/${quotation.project.id}`} variant="secondary" className="w-full">
                    <Icon name="tool" />
                    Lihat proyek {quotation.project.project_number}
                  </ButtonLink>
                )}
                {wa && awaiting && (
                  <ButtonLink href={wa} variant="secondary" className="w-full">
                    <Icon name="messageCircle" />
                    Kirim pesan WhatsApp
                  </ButtonLink>
                )}
                {awaiting && !can("quotations.approve") && (
                  <p className="text-xs text-ink-muted">Jawaban customer dicatat oleh Owner atau anggota yang punya izin menyetujui penawaran.</p>
                )}
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Riwayat" />
            <ol className="space-y-3 p-5 text-sm">
              <TimelineItem label="Dibuat" at={quotation.created_at} />
              <TimelineItem label="Dikirim ke customer" at={quotation.sent_at} />
              {quotation.approved_at && <TimelineItem label="Disetujui customer" at={quotation.approved_at} />}
              {quotation.rejected_at && <TimelineItem label="Ditolak customer" at={quotation.rejected_at} />}
            </ol>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirming === "approve"}
        title="Catat penawaran disetujui?"
        description={`${customer?.name} menyetujui ${formatRupiah(quotation.total)}. Status customer otomatis menjadi Customer.`}
        confirmLabel="Ya, disetujui"
        loading={action.isPending}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          action.mutate("approve", {
            onSuccess: () => (toast.success("Penawaran disetujui", "Lanjutkan dengan menjadikannya proyek."), setConfirming(null)),
            onError: (e) => toast.error("Gagal menyimpan", errorMessage(e)),
          })
        }
      />
      <ConfirmDialog
        open={confirming === "reject"}
        title="Catat penawaran ditolak?"
        description="Penawaran tetap tersimpan sebagai riwayat. Anda masih bisa menduplikatnya untuk penawaran baru."
        confirmLabel="Ya, ditolak"
        tone="danger"
        loading={action.isPending}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          action.mutate("reject", {
            onSuccess: () => (toast.success("Penawaran ditandai ditolak"), setConfirming(null)),
            onError: (e) => toast.error("Gagal menyimpan", errorMessage(e)),
          })
        }
      />
      <ConfirmDialog
        open={confirming === "convert"}
        title="Jadikan proyek?"
        description={`Proyek baru dibuat untuk ${customer?.name} dengan nilai kontrak ${formatRupiah(quotation.total)}. Satu penawaran hanya bisa menjadi satu proyek.`}
        confirmLabel="Buat proyek"
        loading={convert.isPending}
        onClose={() => setConfirming(null)}
        onConfirm={() =>
          convert.mutate(undefined, {
            onSuccess: (result) => {
              toast.success("Proyek dibuat", result.data.project_number);
              router.push(`/projects/${result.data.id}`);
            },
            onError: (e) => toast.error("Proyek gagal dibuat", errorMessage(e)),
          })
        }
      />
    </>
  );
}

function TimelineItem({ label, at }: { label: string; at: string | null }) {
  return (
    <li className="flex gap-3">
      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", at ? "bg-ink" : "border border-line-strong bg-surface")} aria-hidden />
      <div>
        <p className={at ? "text-ink" : "text-ink-faint"}>{label}</p>
        {at && <p className="text-xs text-ink-muted">{formatDateTime(at)}</p>}
      </div>
    </li>
  );
}
