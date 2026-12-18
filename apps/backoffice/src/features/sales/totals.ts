import type { DiscountType } from "@/lib/types";

/**
 * Pratinjau total di browser; angka resmi tetap dihitung ulang oleh API (DocumentTotals).
 * Dihitung dalam sen (bilangan bulat) dengan pembulatan half-up agar sama dengan server.
 */
const toCents = (value: string | number) => Math.round((Number(String(value).replace(",", ".")) || 0) * 100);
const roundDiv = (value: number, divisor: number) => Math.sign(value) * Math.round(Math.abs(value) / divisor);

export function previewTotals(items: { quantity: string; unit_price: string }[], discountType: DiscountType, discountValue: string, taxRate: string | null) {
  const lines = items.map((item) => roundDiv(toCents(item.quantity) * toCents(item.unit_price), 100));
  const subtotal = lines.reduce((sum, line) => sum + line, 0);
  let discount = discountType === "amount" ? toCents(discountValue) : roundDiv(subtotal * toCents(discountValue), 10000);
  discount = Math.min(Math.max(discount, 0), subtotal);
  const taxable = subtotal - discount;
  const tax = taxRate === null ? 0 : roundDiv(taxable * toCents(taxRate), 10000);

  const rupiah = (cents: number) => cents / 100;
  return { lines: lines.map(rupiah), subtotal: rupiah(subtotal), discount: rupiah(discount), tax: rupiah(tax), total: rupiah(taxable + tax) };
}
