"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { ButtonLink } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { ListPanel, Pagination, rowNumber, SearchInput, SegmentedFilter } from "@/components/ui/list";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { type DateRange, INVOICE_STATUS, type InvoiceFilter, useInvoices } from "@/features/finance/api";
import { InvoiceStatusBadge } from "@/features/finance/status";
import { formatRupiah } from "@/features/sales/api";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Invoice } from "@/lib/types";

const filters: { value: InvoiceFilter; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "unpaid", label: "Belum lunas" },
  { value: "overdue", label: INVOICE_STATUS.overdue },
  { value: "paid", label: INVOICE_STATUS.paid },
  { value: "draft", label: INVOICE_STATUS.draft },
  { value: "cancelled", label: INVOICE_STATUS.cancelled },
];

export default function InvoicesPage() {
  return (
    <RequirePermission permission="invoices.view">
      <Invoices />
    </RequirePermission>
  );
}

function Invoices() {
  const { can } = useSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<InvoiceFilter>("");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const invoices = useInvoices({ search: search.trim(), status, range, page });
  const rows = invoices.data?.data ?? [];
  const filtered = search.trim() !== "" || status !== "" || range.from !== "" || range.to !== "";

  return (
    <>
      <PageHeader
        title="Invoice"
        actions={
          can("invoices.create") && (
            <ButtonLink href="/invoices/new">
              <Icon name="plus" />
              Buat invoice
            </ButtonLink>
          )
        }
      />

      <ListPanel
        toolbar={
          <>
            <SearchInput label="Cari invoice" placeholder="Cari nomor, perihal, atau customer" value={search} onChange={(v) => (setSearch(v), setPage(1))} />
            <DateRangePicker value={range} onChange={(v) => (setRange(v), setPage(1))} />
            <SegmentedFilter label="Status invoice" options={filters} value={status} onChange={(v) => (setStatus(v), setPage(1))} />
          </>
        }
      >
        {invoices.isPending ? (
          <TableSkeleton cols={7} />
        ) : invoices.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(invoices.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada invoice yang cocok" : "Belum ada invoice"}
            description={
              filtered ? "Coba kata kunci, status, atau tanggal lain." : "Buat invoice langsung, atau dari halaman proyek agar terhubung ke termin proyeknya."
            }
            action={
              !filtered &&
              can("invoices.create") && (
                <ButtonLink href="/invoices/new" variant="secondary">
                  <Icon name="plus" />
                  Buat invoice
                </ButtonLink>
              )
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <ThNo />
                    <Th>Invoice</Th>
                    <Th>Customer</Th>
                    <Th>Jatuh tempo</Th>
                    <Th className="text-right">Total</Th>
                    <Th className="text-right">Sisa</Th>
                    <Th>Status</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((q, i) => (
                    <tr key={q.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(invoices.data?.meta, i)} />
                      <Td>
                        <p className="line-clamp-1 font-medium text-ink">{q.title}</p>
                        <p className="text-xs text-ink-muted tabular-nums">{q.invoice_number}</p>
                      </Td>
                      <Td className="text-ink-muted">{q.customer?.name}</Td>
                      <Td className="whitespace-nowrap text-ink-muted">
                        {q.due_date ? formatDate(q.due_date) : "—"}
                        <p className="text-xs text-ink-faint">dibuat {formatDate(q.invoice_date)}</p>
                      </Td>
                      <Td className="text-right whitespace-nowrap text-ink-muted tabular-nums">{formatRupiah(q.total)}</Td>
                      <Td className="text-right font-medium whitespace-nowrap text-ink tabular-nums">
                        {q.status === "cancelled" || q.status === "draft" ? "—" : formatRupiah(q.balance)}
                      </Td>
                      <Td>
                        <InvoiceStatusBadge status={q.display_status} />
                      </Td>
                      <Td className="text-right">
                        <Actions invoice={q} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((q) => (
                <li key={q.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-medium text-ink">{q.title}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {q.invoice_number} · {q.customer?.name}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-medium text-ink tabular-nums">{formatRupiah(q.status === "issued" || q.status === "partial" ? q.balance : q.total)}</p>
                      {(q.status === "issued" || q.status === "partial") && <p className="text-xs text-ink-faint">sisa dari {formatRupiah(q.total)}</p>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <InvoiceStatusBadge status={q.display_status} />
                    <Actions invoice={q} />
                  </div>
                </li>
              ))}
            </ul>

            {invoices.data && <Pagination meta={invoices.data.meta} noun="invoice" onPage={setPage} />}
          </>
        )}
      </ListPanel>
    </>
  );
}

function Actions({ invoice }: { invoice: Invoice }) {
  const { can } = useSession();
  const editable = invoice.status === "draft" && can("invoices.update");
  return <IconButton icon={editable ? "edit" : "eye"} label={editable ? "Ubah draf" : "Lihat invoice"} href={`/invoices/${invoice.id}`} />;
}
