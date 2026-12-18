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
import { formatRupiah, QUOTATION_STATUS, useQuotations } from "@/features/sales/api";
import { QuotationStatusBadge } from "@/features/sales/status";
import { errorMessage, formatDate } from "@/lib/format";
import type { DateRange } from "@/features/finance/api";
import { useSession } from "@/lib/session";
import type { Quotation, QuotationDisplayStatus } from "@/lib/types";

const filters: { value: "" | QuotationDisplayStatus; label: string }[] = [
  { value: "", label: "Semua" },
  ...(["draft", "sent", "approved", "rejected", "expired"] as const).map((value) => ({ value, label: QUOTATION_STATUS[value] })),
];

export default function QuotationsPage() {
  return (
    <RequirePermission permission="quotations.view">
      <Quotations />
    </RequirePermission>
  );
}

function Quotations() {
  const { can } = useSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | QuotationDisplayStatus>("");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const quotations = useQuotations({ search: search.trim(), status, range, page });
  const rows = quotations.data?.data ?? [];
  const filtered = search.trim() !== "" || status !== "" || range.from !== "" || range.to !== "";

  return (
    <>
      <PageHeader
        title="Penawaran"
        actions={
          can("quotations.create") && (
            <ButtonLink href="/quotations/new">
              <Icon name="plus" />
              Buat penawaran
            </ButtonLink>
          )
        }
      />

      <ListPanel
        toolbar={
          <>
            <SearchInput label="Cari penawaran" placeholder="Cari nomor, perihal, atau customer" value={search} onChange={(v) => (setSearch(v), setPage(1))} />
            <DateRangePicker value={range} onChange={(v) => (setRange(v), setPage(1))} />
            <SegmentedFilter label="Status penawaran" options={filters} value={status} onChange={(v) => (setStatus(v), setPage(1))} />
          </>
        }
      >
        {quotations.isPending ? (
          <TableSkeleton cols={6} />
        ) : quotations.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(quotations.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada penawaran yang cocok" : "Belum ada penawaran"}
            description={filtered ? "Coba kata kunci, status, atau tanggal lain." : "Buat penawaran harga, unduh sebagai PDF, lalu kirim ke customer."}
            action={
              !filtered &&
              can("quotations.create") && (
                <ButtonLink href="/quotations/new" variant="secondary">
                  <Icon name="plus" />
                  Buat penawaran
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
                    <Th>Penawaran</Th>
                    <Th>Customer</Th>
                    <Th>Tanggal</Th>
                    <Th className="text-right">Total</Th>
                    <Th>Status</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((q, i) => (
                    <tr key={q.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(quotations.data?.meta, i)} />
                      <Td>
                        <p className="line-clamp-1 font-medium text-ink">{q.title}</p>
                        <p className="text-xs text-ink-muted tabular-nums">{q.quotation_number}</p>
                      </Td>
                      <Td className="text-ink-muted">{q.customer?.name}</Td>
                      <Td className="whitespace-nowrap text-ink-muted">
                        {formatDate(q.quotation_date)}
                        {q.valid_until && <p className="text-xs text-ink-faint">berlaku s.d. {formatDate(q.valid_until)}</p>}
                      </Td>
                      <Td className="text-right font-medium whitespace-nowrap text-ink tabular-nums">{formatRupiah(q.total)}</Td>
                      <Td>
                        <QuotationStatusBadge status={q.display_status} />
                      </Td>
                      <Td className="text-right">
                        <Actions quotation={q} />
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
                        {q.quotation_number} · {q.customer?.name}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium text-ink tabular-nums">{formatRupiah(q.total)}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <QuotationStatusBadge status={q.display_status} />
                    <Actions quotation={q} />
                  </div>
                </li>
              ))}
            </ul>

            {quotations.data && <Pagination meta={quotations.data.meta} noun="penawaran" onPage={setPage} />}
          </>
        )}
      </ListPanel>
    </>
  );
}

function Actions({ quotation }: { quotation: Quotation }) {
  const { can } = useSession();
  const editable = quotation.status === "draft" && can("quotations.update");
  return <IconButton icon={editable ? "edit" : "eye"} label={editable ? "Ubah draf" : "Lihat penawaran"} href={`/quotations/${quotation.id}`} />;
}
