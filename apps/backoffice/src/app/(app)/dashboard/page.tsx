"use client";

import Link from "next/link";
import { RequirePermission } from "@/components/layout/require-permission";
import { cn } from "@/components/ui/cn";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/features/finance/api";
import { CashflowChart, compactRupiah } from "@/features/finance/cashflow-chart";
import { formatRupiah } from "@/features/sales/api";
import { ProjectStatusBadge } from "@/features/sales/status";
import { errorMessage, formatDate } from "@/lib/format";
import { visibleTenantNavigation } from "@/lib/navigation";
import { useSession } from "@/lib/session";
import type { Dashboard } from "@/lib/types";

export default function DashboardPage() {
  return (
    <RequirePermission permission="dashboard.view">
      <DashboardView />
    </RequirePermission>
  );
}

function DashboardView() {
  const { can, hasModule } = useSession();
  const dashboard = useDashboard(6);
  const shortcuts = visibleTenantNavigation(can, hasModule)
    .flatMap((group) => group.items)
    .filter((item) => item.href !== "/dashboard");
  const data = dashboard.data;
  const hasSummary = !!data && Object.keys(data).length > 0;

  return (
    <>
      <PageHeader title="Beranda" />

      {dashboard.isPending ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : dashboard.isError ? (
        <Alert tone="danger">{errorMessage(dashboard.error)}</Alert>
      ) : (
        hasSummary && <Summary data={data} />
      )}

      <section aria-labelledby="shortcut-title" className={cn(hasSummary && "mt-8")}>
        <h2 id="shortcut-title" className={cn("mb-3 text-sm font-semibold text-ink", !hasSummary && "sr-only")}>
          Menu
        </h2>
        {shortcuts.length === 0 ? (
          <Card className="px-5 py-6 text-sm text-ink-muted">Peran Anda saat ini hanya dapat membuka Beranda.</Card>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {shortcuts.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex h-full items-center gap-2.5 rounded-[var(--radius-card)] border border-line bg-surface px-3.5 py-3 text-sm font-medium text-ink transition-colors hover:border-brand-500/30 hover:bg-brand-50/40"
                >
                  <Icon name={item.icon} className="h-4 w-4 shrink-0 text-ink-muted" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Summary({ data }: { data: Dashboard }) {
  const { can } = useSession();
  const link = (href: string, permission: string) => (can(permission) ? href : undefined);
  const { finance, sales, projects, profitability, lead_sources: leadSources } = data;
  const thisMonth = finance?.cashflow.at(-1);

  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {finance && (
          <>
            <Stat
              label="Saldo kas & bank"
              value={compactRupiah(Number(finance.cash_total))}
              title={formatRupiah(finance.cash_total)}
              href={link("/accounts", "accounts.manage")}
            />
            <Stat
              label="Belum dibayar customer"
              value={compactRupiah(Number(finance.outstanding.amount))}
              title={formatRupiah(finance.outstanding.amount)}
              note={`${finance.outstanding.count} invoice`}
              href={link("/invoices", "invoices.view")}
            />
            <Stat
              label="Lewat jatuh tempo"
              value={compactRupiah(Number(finance.overdue.amount))}
              title={formatRupiah(finance.overdue.amount)}
              note={finance.overdue.count ? `${finance.overdue.count} invoice perlu ditagih` : "Tidak ada"}
              alert={finance.overdue.count > 0}
              href={link("/invoices", "invoices.view")}
            />
            {thisMonth && (
              <Stat
                label="Selisih bulan ini"
                value={compactRupiah(Number(thisMonth.net))}
                title={formatRupiah(thisMonth.net)}
                note={`masuk ${compactRupiah(Number(thisMonth.in))} · keluar ${compactRupiah(Number(thisMonth.out))}`}
              />
            )}
          </>
        )}
        {sales && (
          <>
            <Stat
              label="Lead & prospek aktif"
              value={String(sales.open_leads)}
              note={`${sales.new_this_month} customer baru bulan ini`}
              href={link("/customers", "customers.view")}
            />
            <Stat
              label="Penawaran menunggu jawaban"
              value={String(sales.quotations_waiting)}
              note={sales.quotations_waiting ? `senilai ${compactRupiah(Number(sales.quotations_waiting_value))}` : undefined}
              href={link("/quotations", "quotations.view")}
            />
          </>
        )}
        {projects && (
          <>
            <Stat
              label="Proyek dikerjakan"
              value={String(projects.in_progress)}
              note={`${projects.upcoming} siap mulai · ${projects.on_hold} ditunda`}
              href={link("/projects", "projects.view")}
            />
            <Stat label="Proyek selesai" value={String(projects.completed)} href={link("/projects", "projects.view")} />
          </>
        )}
      </ul>

      {finance && (
        <div className="grid items-start gap-5 xl:grid-cols-3">
          <Card className="min-w-0 xl:col-span-2">
            <CardHeader title="Arus kas 6 bulan" description="Uang masuk dari pembayaran invoice dan uang keluar dari pengeluaran." />
            <CashflowChart data={finance.cashflow} />
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Kas & bank" />
              <ul className="divide-y divide-line text-sm">
                {finance.cash_accounts.map((account) => (
                  <li key={account.id} className="flex items-baseline justify-between gap-3 px-5 py-2.5">
                    <span className="text-ink-muted">{account.name}</span>
                    <span className={cn("font-medium tabular-nums", Number(account.balance) < 0 ? "text-danger-600" : "text-ink")}>
                      {formatRupiah(account.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Biaya terbesar bulan ini" />
              {finance.top_expenses_this_month.length === 0 ? (
                <p className="px-5 py-4 text-sm text-ink-muted">Belum ada pengeluaran bulan ini.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {finance.top_expenses_this_month.map((row) => (
                    <li key={row.id} className="flex items-baseline justify-between gap-3 px-5 py-2.5">
                      <span className="text-ink-muted">{row.name}</span>
                      <span className="font-medium text-ink tabular-nums">{formatRupiah(row.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {(profitability || finance) && (
        <div className="grid items-start gap-5 xl:grid-cols-3">
          {profitability && (
            <Card className="min-w-0 xl:col-span-2">
              <CardHeader title="Laba kotor per proyek" description="Nilai kontrak dikurangi pengeluaran yang dicatat ke proyek." />
              {profitability.length === 0 ? (
                <p className="px-5 py-6 text-sm text-ink-muted">Belum ada proyek berjalan atau selesai.</p>
              ) : (
                <>
                  <ul className="divide-y divide-line text-sm md:hidden">
                    {profitability.map((row) => (
                      <li key={row.id}>
                        <Link href={`/projects/${row.id}`} className="block px-5 py-3">
                          <span className="flex items-start justify-between gap-3">
                            <span className="min-w-0 font-medium text-ink">{row.name}</span>
                            <span className={cn("shrink-0 font-semibold tabular-nums", Number(row.profit) < 0 ? "text-danger-600" : "text-ink")}>
                              {compactRupiah(Number(row.profit))}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-xs text-ink-muted tabular-nums">
                            Kontrak {compactRupiah(Number(row.contract_value))} · dibayar {compactRupiah(Number(row.paid))} · biaya{" "}
                            {compactRupiah(Number(row.expenses))}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[620px] text-sm tabular-nums">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-ink-muted">
                          <th className="px-5 py-2 font-medium">Proyek</th>
                          <th className="py-2 text-right font-medium">Kontrak</th>
                          <th className="py-2 text-right font-medium">Dibayar</th>
                          <th className="py-2 text-right font-medium">Biaya</th>
                          <th className="px-5 py-2 text-right font-medium">Laba kotor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {profitability.map((row) => (
                          <tr key={row.id}>
                            <td className="px-5 py-2.5">
                              <Link href={`/projects/${row.id}`} className="font-medium text-ink hover:underline">
                                {row.name}
                              </Link>
                              <p className="flex items-center gap-2 text-xs text-ink-muted">
                                {row.customer} <ProjectStatusBadge status={row.status} />
                              </p>
                            </td>
                            <td className="py-2.5 text-right text-ink">{compactRupiah(Number(row.contract_value))}</td>
                            <td className="py-2.5 text-right text-ink-muted">{compactRupiah(Number(row.paid))}</td>
                            <td className="py-2.5 text-right text-ink-muted">{compactRupiah(Number(row.expenses))}</td>
                            <td className={cn("px-5 py-2.5 text-right font-medium", Number(row.profit) < 0 ? "text-danger-600" : "text-ink")}>
                              {compactRupiah(Number(row.profit))}
                              {row.margin !== null && <span className="ml-1 text-xs font-normal text-ink-faint">{row.margin}%</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Card>
          )}

          {finance && (
            <Card>
              <CardHeader title="Tagihan belum lunas" />
              {finance.due_soon.length === 0 ? (
                <p className="px-5 py-4 text-sm text-ink-muted">Semua invoice sudah lunas.</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {finance.due_soon.map((invoice) => (
                    <li key={invoice.id}>
                      <Link href={`/invoices/${invoice.id}`} className="flex items-start justify-between gap-3 px-5 py-2.5 hover:bg-panel/40">
                        <span className="min-w-0">
                          <span className="block truncate text-ink">{invoice.customer}</span>
                          <span className={cn("text-xs", invoice.is_overdue ? "font-medium text-danger-600" : "text-ink-faint")}>
                            {invoice.due_date ? `${invoice.is_overdue ? "Lewat" : "Jatuh tempo"} ${formatDate(invoice.due_date)}` : "Tanpa jatuh tempo"}
                          </span>
                        </span>
                        <span className="font-medium text-ink tabular-nums">{formatRupiah(invoice.balance)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      )}

      {leadSources && leadSources.length > 0 && (
        <Card>
          <CardHeader title="Customer datang dari mana" description="Jumlah calon customer per sumber, dan berapa yang akhirnya menjadi customer." />
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-muted">
                  <th className="px-5 py-2 font-medium">Sumber</th>
                  <th className="py-2 text-right font-medium">Calon</th>
                  <th className="py-2 text-right font-medium">Jadi customer</th>
                  <th className="px-5 py-2 text-right font-medium sm:w-1/3 sm:text-left">Konversi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leadSources.map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-2.5 text-ink">{row.name}</td>
                    <td className="py-2.5 text-right text-ink">{row.leads}</td>
                    <td className="py-2.5 text-right text-ink">{row.converted}</td>
                    <td className="px-5 py-2.5">
                      <span className="flex items-center gap-2">
                        <span className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-panel sm:block">
                          <span className="block h-full rounded-full bg-[#257de0]" style={{ width: `${row.rate}%` }} />
                        </span>
                        <span className="w-12 text-right text-xs text-ink-muted">{row.rate}%</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, note, title, href, alert }: { label: string; value: string; note?: string; title?: string; href?: string; alert?: boolean }) {
  const body = (
    <>
      <p className="text-xs font-medium text-ink-muted">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", alert ? "text-danger-600" : "text-ink")} title={title}>
        {value}
      </p>
      {note && <p className="mt-0.5 truncate text-xs text-ink-faint">{note}</p>}
    </>
  );
  const box = "block h-full rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5 shadow-[var(--shadow-raised)]";
  return (
    <li>
      {href ? (
        <Link href={href} className={cn(box, "transition-colors hover:border-brand-500/30")}>
          {body}
        </Link>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}
