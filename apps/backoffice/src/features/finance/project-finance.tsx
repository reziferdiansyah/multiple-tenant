"use client";

import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Card, CardHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { formatRupiah } from "@/features/sales/api";
import { useSession } from "@/lib/session";
import type { Project } from "@/lib/types";
import { useInvoices } from "./api";
import { InvoiceStatusBadge } from "./status";

/** Ringkasan uang satu proyek: tagihan, uang masuk, biaya, laba kotor. */
export function ProjectFinanceCard({ project }: { project: Project }) {
  const { can, hasModule } = useSession();
  const finance = project.finance;
  const invoices = useInvoices({ projectId: project.id, perPage: 10 }, !!finance && can("invoices.view"));
  if (!finance || !hasModule("finance")) return null;

  const profit = Number(finance.profit);
  const rows: [string, string, string?][] = [
    ["Nilai kontrak", project.contract_value],
    ["Sudah ditagih", finance.invoiced],
    ["Sudah dibayar customer", finance.paid],
    ["Pengeluaran proyek", finance.expenses],
  ];

  return (
    <Card>
      <CardHeader title="Keuangan proyek" icon="wallet" />
      <dl className="space-y-1.5 px-5 pt-4 text-sm tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="text-ink">{formatRupiah(value)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
          <dt className="font-medium text-ink">Laba kotor</dt>
          <dd className={cn("font-semibold", profit < 0 ? "text-danger-600" : "text-ink")}>{formatRupiah(finance.profit)}</dd>
        </div>
        <p className="text-xs text-ink-faint">Nilai kontrak dikurangi pengeluaran proyek.</p>
      </dl>

      {invoices.data && invoices.data.data.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {invoices.data.data.map((invoice) => (
            <li key={invoice.id}>
              <Link href={`/invoices/${invoice.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm hover:bg-panel/40">
                <span className="min-w-0">
                  <span className="block truncate text-ink">{invoice.title}</span>
                  <span className="text-xs text-ink-faint tabular-nums">
                    {invoice.invoice_number} · {formatRupiah(invoice.total)}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap">
                  <InvoiceStatusBadge status={invoice.display_status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 space-y-2 border-t border-line p-5">
        {can("invoices.create") && project.status !== "cancelled" && (
          <ButtonLink href={`/invoices/new?project=${project.id}`} variant="secondary" className="w-full">
            <Icon name="fileText" />
            {Number(finance.uninvoiced) > 0 ? `Tagih ${formatRupiah(finance.uninvoiced)} lagi` : "Buat invoice"}
          </ButtonLink>
        )}
        {can("expenses.create") && project.status !== "cancelled" && (
          <ButtonLink href={`/expenses/new?project=${project.id}`} variant="secondary" className="w-full">
            <Icon name="wallet" />
            Catat pengeluaran
          </ButtonLink>
        )}
        {can("expenses.view") && finance.expenses_count > 0 && (
          <Link href={`/expenses?project=${project.id}`} className="block pt-1 text-center text-sm text-ink-muted hover:text-ink hover:underline">
            Lihat {finance.expenses_count} pengeluaran
          </Link>
        )}
      </div>
    </Card>
  );
}
