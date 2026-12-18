"use client";

import { useId, useState } from "react";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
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
      <div className="max-w-5xl space-y-5">
        <Skeleton className="h-48 w-full" />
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

/*
 * Tabel item: satu baris per item (Uraian · Jumlah · Satuan · Harga satuan · Subtotal).
 * Di HP setiap baris menjadi tumpukan kecil karena kolomnya tidak muat.
 */
const COLS = "md:grid md:grid-cols-[minmax(0,1fr)_4.5rem_6.5rem_8.5rem_8.5rem_2.25rem] md:items-center md:gap-2";

/**
 * Rincian harga dalam satu kartu: tabel item, lalu "Tambah item" di kiri dan total di kanan.
 * Diskon dan pajak tersembunyi sampai diminta ("+ Diskon", "+ Pajak").
 */
export function ItemsSection({
  title,
  items,
  pricing,
  totals,
  errorFor: err,
  onItems,
  onPricing,
}: {
  title: string;
  items: ItemRow[];
  pricing: Pricing;
  totals: ReturnType<typeof previewTotals>;
  errorFor: (field: string) => string | undefined;
  onItems: (items: ItemRow[]) => void;
  onPricing: (patch: Partial<Pricing>) => void;
}) {
  const listId = useId();
  const [discountOpen, setDiscountOpen] = useState(Number(pricing.discount_value) > 0);
  const showDiscount = discountOpen || !!err("discount_value");
  const setPricing = <K extends keyof Pricing>(key: K, value: Pricing[K]) => onPricing({ [key]: value } as Partial<Pricing>);
  const setItem = (key: string, patch: Partial<ItemRow>) => onItems(items.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const mobileLabel = "mb-1 block text-xs text-ink-muted md:hidden";
  const head = "py-2 text-xs font-medium text-ink-muted";

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
      <h2 className="px-5 pt-4 pb-3 text-sm font-semibold text-ink">{title}</h2>
      <datalist id={listId}>
        {UNITS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>

      <div className={cn("hidden border-y border-line bg-panel/60 px-5", COLS)} aria-hidden>
        <span className={head}>Uraian</span>
        <span className={cn(head, "text-right")}>Jumlah</span>
        <span className={head}>Satuan</span>
        <span className={cn(head, "text-right")}>Harga satuan (Rp)</span>
        <span className={cn(head, "text-right")}>Subtotal</span>
        <span />
      </div>

      <ol className="divide-y divide-line border-t border-line md:border-t-0">
        {items.map((row, index) => {
          const fieldError = (field: string) => err(`items.${index}.${field}`);
          const rowErrors = ["description", "quantity", "unit", "unit_price"].map(fieldError).filter(Boolean);
          const remove = items.length > 1 && (
            <IconButton icon="trash" tone="danger" label={`Hapus item ${index + 1}`} onClick={() => onItems(items.filter((r) => r.key !== row.key))} />
          );
          return (
            <li key={row.key} className="px-5 py-3">
              <div className={cn("space-y-2 md:space-y-0", COLS)}>
                <label className="block">
                  <span className={mobileLabel}>Uraian item {index + 1}</span>
                  <Input
                    aria-label={`Uraian item ${index + 1}`}
                    aria-invalid={!!fieldError("description")}
                    maxLength={500}
                    placeholder="Contoh: Pengeboran sumur dalam"
                    value={row.description}
                    onChange={(e) => setItem(row.key, { description: e.target.value })}
                  />
                </label>
                <div className="grid grid-cols-[minmax(0,4.5rem)_minmax(0,1fr)_minmax(0,1.4fr)] gap-2 md:contents">
                  <label className="block">
                    <span className={mobileLabel}>Jumlah</span>
                    <Input
                      aria-label={`Jumlah item ${index + 1}`}
                      aria-invalid={!!fieldError("quantity")}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      className="text-right tabular-nums"
                      value={row.quantity}
                      onChange={(e) => setItem(row.key, { quantity: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className={mobileLabel}>Satuan</span>
                    <Input
                      aria-label={`Satuan item ${index + 1}`}
                      list={listId}
                      maxLength={30}
                      placeholder="meter"
                      value={row.unit}
                      onChange={(e) => setItem(row.key, { unit: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className={mobileLabel}>Harga satuan (Rp)</span>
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
                      onChange={(e) => setItem(row.key, { unit_price: e.target.value })}
                    />
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2 md:contents">
                  <p className="text-sm md:text-right">
                    <span className="mr-1.5 text-xs text-ink-muted md:hidden">Subtotal</span>
                    <span className="font-medium text-ink tabular-nums">{formatRupiah(totals.lines[index] ?? 0)}</span>
                  </p>
                  <div className="-mr-2 flex justify-end md:mr-0">{remove}</div>
                </div>
              </div>
              {rowErrors.length > 0 && <p className="mt-1.5 text-xs text-danger-600">{rowErrors.join(" ")}</p>}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col gap-4 border-t border-line px-5 py-4 md:flex-row md:items-start md:justify-between">
        <div>
          <Button variant="secondary" size="sm" onClick={() => onItems([...items, newRow()])} disabled={items.length >= 100}>
            <Icon name="plus" />
            Tambah item
          </Button>
          {err("items") && <p className="mt-2 text-xs text-danger-600">{err("items")}</p>}
        </div>

        <dl className="space-y-2 text-sm tabular-nums md:w-80">
          <TotalRow label="Subtotal" value={formatRupiah(totals.subtotal)} />

          {showDiscount && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-muted">Diskon</dt>
              <dd className="flex items-center gap-1.5">
                <Select
                  aria-label="Jenis diskon"
                  className="w-20!"
                  value={pricing.discount_type}
                  onChange={(e) => setPricing("discount_type", e.target.value as DiscountType)}
                >
                  <option value="amount">Rp</option>
                  <option value="percent">%</option>
                </Select>
                <Input
                  aria-label="Nilai diskon"
                  aria-invalid={!!err("discount_value")}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={pricing.discount_type === "percent" ? 100 : undefined}
                  step="any"
                  placeholder="0"
                  className="w-28! text-right"
                  value={pricing.discount_value}
                  onChange={(e) => setPricing("discount_value", e.target.value)}
                />
                <IconButton
                  icon="close"
                  label="Hapus diskon"
                  onClick={() => {
                    setDiscountOpen(false);
                    setPricing("discount_value", "");
                  }}
                />
              </dd>
            </div>
          )}
          {err("discount_value") && <p className="text-right text-xs text-danger-600">{err("discount_value")}</p>}

          {pricing.tax_enabled && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-muted">Pajak</dt>
              <dd className="flex items-center gap-1.5">
                <Input
                  aria-label="Tarif pajak (persen)"
                  aria-invalid={!!err("tax_rate")}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="any"
                  className="w-16! text-right"
                  value={pricing.tax_rate}
                  onChange={(e) => setPricing("tax_rate", e.target.value)}
                />
                <span className="text-ink-muted">%</span>
                <span className="w-24 text-right text-ink">{formatRupiah(totals.tax)}</span>
                <IconButton icon="close" label="Hapus pajak" onClick={() => setPricing("tax_enabled", false)} />
              </dd>
            </div>
          )}
          {err("tax_rate") && <p className="text-right text-xs text-danger-600">{err("tax_rate")}</p>}

          {(!showDiscount || !pricing.tax_enabled) && (
            <div className="flex justify-end gap-3 text-xs">
              {!showDiscount && (
                <button type="button" className="cursor-pointer font-medium text-brand-600 hover:underline" onClick={() => setDiscountOpen(true)}>
                  + Diskon
                </button>
              )}
              {!pricing.tax_enabled && (
                <button type="button" className="cursor-pointer font-medium text-brand-600 hover:underline" onClick={() => setPricing("tax_enabled", true)}>
                  + Pajak
                </button>
              )}
            </div>
          )}

          <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
            <dt className="font-medium text-ink">Total</dt>
            <dd className="text-lg font-semibold text-ink">{formatRupiah(totals.total)}</dd>
          </div>
        </dl>
      </div>
    </section>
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
