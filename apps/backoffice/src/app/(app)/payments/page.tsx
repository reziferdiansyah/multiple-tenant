"use client";

import Link from "next/link";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Select } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { ListPanel, Pagination, rowNumber, SearchInput } from "@/components/ui/list";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { PAYMENT_METHODS, thisMonth, useAccounts, usePayments, type DateRange } from "@/features/finance/api";
import { formatRupiah } from "@/features/sales/api";
import { ConfirmDialog } from "@/features/sales/confirm";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Payment, PaymentMethod } from "@/lib/types";

export default function PaymentsPage() {
  return (
    <RequirePermission permission="payments.view">
      <Payments />
    </RequirePermission>
  );
}

function Payments() {
  const { can } = useSession();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState<"" | PaymentMethod>("");
  const [cashAccountId, setCashAccountId] = useState<number | null>(null);
  const [range, setRange] = useState<DateRange>(thisMonth);
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<Payment | null>(null);
  const accounts = useAccounts();
  const payments = usePayments({ search: search.trim(), method, cashAccountId, range, page });
  const rows = payments.data?.data ?? [];
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/payments/${id}`, { method: "DELETE" }));
  const reset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => (setter(value), setPage(1));

  return (
    <>
      <PageHeader title="Pembayaran" />

      <ListPanel
        toolbar={
          <div className="flex w-full flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput label="Cari pembayaran" placeholder="Cari nomor, invoice, customer, atau referensi" value={search} onChange={reset(setSearch)} />
              <DateRangePicker value={range} onChange={reset(setRange)} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label="Cara bayar" className="w-auto!" value={method} onChange={(e) => reset(setMethod)(e.target.value as "" | PaymentMethod)}>
                <option value="">Semua cara bayar</option>
                {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHODS[m]}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Masuk ke akun"
                className="w-auto!"
                value={cashAccountId ?? ""}
                onChange={(e) => reset(setCashAccountId)(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Semua kas & bank</option>
                {accounts.data
                  ?.filter((a) => a.type === "cash")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
              {payments.data && (
                <p className="ml-auto text-sm text-ink-muted">
                  Total diterima <span className="font-semibold text-ink tabular-nums">{formatRupiah(payments.data.summary.total_amount)}</span>
                </p>
              )}
            </div>
          </div>
        }
      >
        {payments.isPending ? (
          <TableSkeleton cols={6} />
        ) : payments.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(payments.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="Belum ada pembayaran di rentang ini"
            description="Pembayaran dicatat dari halaman invoice: buka invoice yang sudah terbit, lalu pilih Catat pembayaran."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <ThNo />
                    <Th>Tanggal</Th>
                    <Th>Invoice</Th>
                    <Th>Cara bayar</Th>
                    <Th className="text-right">Jumlah</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((payment, i) => (
                    <tr key={payment.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(payments.data?.meta, i)} />
                      <Td className="whitespace-nowrap text-ink-muted">
                        {formatDate(payment.payment_date)}
                        <p className="text-xs text-ink-faint tabular-nums">{payment.payment_number}</p>
                      </Td>
                      <Td>
                        <Link href={`/invoices/${payment.invoice_id}`} className="font-medium text-ink hover:underline">
                          {payment.invoice?.customer?.name}
                        </Link>
                        <p className="text-xs text-ink-muted">
                          {payment.invoice?.invoice_number} · {payment.invoice?.title}
                        </p>
                      </Td>
                      <Td className="text-ink-muted">
                        {PAYMENT_METHODS[payment.method]}
                        <p className="text-xs text-ink-faint">
                          ke {payment.cash_account?.name}
                          {payment.reference && ` · ${payment.reference}`}
                        </p>
                      </Td>
                      <Td className="text-right font-medium whitespace-nowrap text-ink tabular-nums">{formatRupiah(payment.amount)}</Td>
                      <Td className="text-right whitespace-nowrap">
                        <RowActions payment={payment} onRemove={can("payments.delete") ? setRemoving : undefined} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((payment) => (
                <li key={payment.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <Link href={`/invoices/${payment.invoice_id}`} className="font-medium text-ink">
                      {payment.invoice?.customer?.name}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {formatDate(payment.payment_date)} · {PAYMENT_METHODS[payment.method]} ke {payment.cash_account?.name}
                    </p>
                    <p className="text-xs text-ink-faint">{payment.invoice?.invoice_number}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium text-ink tabular-nums">{formatRupiah(payment.amount)}</p>
                    <RowActions payment={payment} onRemove={can("payments.delete") ? setRemoving : undefined} />
                  </div>
                </li>
              ))}
            </ul>

            {payments.data && <Pagination meta={payments.data.meta} noun="pembayaran" onPage={setPage} />}
          </>
        )}
      </ListPanel>

      <ConfirmDialog
        open={removing !== null}
        title="Hapus pembayaran ini?"
        description={removing ? `${removing.payment_number} · ${formatRupiah(removing.amount)} untuk ${removing.invoice?.invoice_number}` : undefined}
        confirmLabel="Hapus pembayaran"
        tone="danger"
        loading={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast.success("Pembayaran dihapus", "Sisa tagihan invoice dihitung ulang.");
              setRemoving(null);
            },
            onError: (e) => toast.error("Pembayaran gagal dihapus", errorMessage(e)),
          })
        }
      >
        <p className="text-sm text-ink-muted">Pakai ini hanya bila pembayaran salah catat.</p>
      </ConfirmDialog>
    </>
  );
}

function RowActions({ payment, onRemove }: { payment: Payment; onRemove?: (payment: Payment) => void }) {
  return (
    <span className="inline-flex">
      {payment.proof && <IconButton icon="paperclip" label="Lihat bukti bayar" href={payment.proof.url} />}
      {onRemove && <IconButton icon="trash" tone="danger" label="Hapus pembayaran" onClick={() => onRemove(payment)} />}
    </span>
  );
}
