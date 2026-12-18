"use client";

import { useId } from "react";
import { cn } from "@/components/ui/cn";
import { Card, CardHeader } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import type { DiscountType, QuotationItem } from "@/lib/types";
import { formatQuantity, formatRupiah } from "./api";
import type { previewTotals } from "./totals";

/*
 * Bagian bersama dokumen harga (penawaran dan invoice): editor item, diskon/pajak, tabel, total.
 */

export type ItemRow = { key: string; description: string; quantity: string; unit: string; unit_price: string };

export const UNITS = ["meter", "titik", "unit", "set", "paket", "hari", "lot", "jam"];

/** "150000.00" -> "150000" untuk isian form. */
export const plain = (value: string) => String(Number(value));

let rowCounter = 0;
export const newRow = (row: Partial<ItemRow> = {}): ItemRow => ({
  key: `row-${++rowCounter}`,
  description: "",
  quantity: "1",
  unit: "",
  unit_price: "",
  ...row,
});

export const rowsFromItems = (items: QuotationItem[] | undefined): ItemRow[] =>
  items?.length
    ? items.map((item) => newRow({ description: item.description, quantity: plain(item.quantity), unit: item.unit ?? "", unit_price: plain(item.unit_price) }))
    : [newRow()];

export const itemsPayload = (rows: ItemRow[]) =>
  rows.map((row) => ({ description: row.description.trim(), quantity: row.quantity, unit: row.unit.trim() || null, unit_price: row.unit_price || 0 }));

export type Pricing = { discount_type: DiscountType; discount_value: string; tax_enabled: boolean; tax_rate: string };

export const pricingFrom = (doc: { discount_type: DiscountType; discount_value: string; tax_rate: string | null } | null): Pricing => ({
  discount_type: doc?.discount_type ?? "amount",
  discount_value: doc && Number(doc.discount_value) > 0 ? plain(doc.discount_value) : "",
  tax_enabled: doc?.tax_rate != null,
  tax_rate: doc?.tax_rate != null ? plain(doc.tax_rate) : "11",
});

export const pricingPayload = (p: Pricing) => ({
  discount_type: p.discount_type,
  discount_value: p.discount_value.trim() || 0,
  tax_rate: p.tax_enabled ? p.tax_rate.trim() || 0 : null,
});

export function EditorSkeleton() {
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

export function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{value}</dd>
    </div>
  );
}

export function ItemsEditor({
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

/** Kartu diskon, pajak, dan total (pratinjau; server menghitung ulang saat simpan). */
export function PricingCard({
  value: form,
  onChange,
  totals,
  errorFor: err,
  children,
}: {
  value: Pricing;
  onChange: (patch: Partial<Pricing>) => void;
  totals: ReturnType<typeof previewTotals>;
  errorFor: (field: string) => string | undefined;
  children?: React.ReactNode;
}) {
  const set = <K extends keyof Pricing>(key: K, value: Pricing[K]) => onChange({ [key]: value } as Partial<Pricing>);
  return (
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
        {children}
      </div>
    </Card>
  );
}

type PricedDocument = {
  items?: QuotationItem[];
  subtotal: string;
  discount_type: DiscountType;
  discount_value: string;
  discount_amount: string;
  tax_rate: string | null;
  tax_amount: string;
  total: string;
};

/** Tabel item + total untuk tampilan dokumen yang sudah terkunci. */
export function DocumentLines({ document: doc, children }: { document: PricedDocument; children?: React.ReactNode }) {
  return (
    <>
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
            {doc.items?.map((item, index) => (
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
        <TotalRow label="Subtotal" value={formatRupiah(doc.subtotal)} />
        {Number(doc.discount_amount) > 0 && (
          <TotalRow
            label={doc.discount_type === "percent" ? `Diskon ${formatQuantity(doc.discount_value)}%` : "Diskon"}
            value={`-${formatRupiah(doc.discount_amount)}`}
          />
        )}
        {doc.tax_rate !== null && <TotalRow label={`Pajak ${formatQuantity(doc.tax_rate)}%`} value={formatRupiah(doc.tax_amount)} />}
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
          <dt className="font-medium text-ink">Total</dt>
          <dd className="text-lg font-semibold text-ink">{formatRupiah(doc.total)}</dd>
        </div>
        {children}
      </dl>
    </>
  );
}

export function TimelineItem({ label, at }: { label: string; at: string | null }) {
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
