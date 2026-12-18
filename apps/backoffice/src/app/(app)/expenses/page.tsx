"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { ButtonLink } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Select } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { ListPanel, Pagination, rowNumber, SearchInput } from "@/components/ui/list";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { thisMonth, useAccounts, useExpenses, type DateRange } from "@/features/finance/api";
import { formatRupiah, useProject } from "@/features/sales/api";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Expense } from "@/lib/types";

/** /expenses, atau /expenses?project=ID untuk pengeluaran satu proyek (semua tanggal). */
export default function ExpensesPage() {
  return (
    <RequirePermission permission="expenses.view">
      <Suspense fallback={<TableSkeleton cols={6} />}>
        <Expenses />
      </Suspense>
    </RequirePermission>
  );
}

function Expenses() {
  const { can } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const projectId = params.get("project") ? Number(params.get("project")) : null;
  const project = useProject(projectId);

  const [search, setSearch] = useState("");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [range, setRange] = useState<DateRange>(() => (projectId ? { from: "", to: "" } : thisMonth()));
  const [page, setPage] = useState(1);
  const accounts = useAccounts();
  const expenses = useExpenses({ search: search.trim(), accountId, projectId, range, page });
  const rows = expenses.data?.data ?? [];
  const reset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => (setter(value), setPage(1));
  const newHref = projectId ? `/expenses/new?project=${projectId}` : "/expenses/new";

  return (
    <>
      <PageHeader
        title="Pengeluaran"
        actions={
          can("expenses.create") && (
            <ButtonLink href={newHref}>
              <Icon name="plus" />
              Catat pengeluaran
            </ButtonLink>
          )
        }
      />

      {projectId && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-muted">Proyek:</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface py-0.5 pr-1 pl-3 font-medium text-ink">
            {project.data ? `${project.data.project_number} · ${project.data.name}` : "…"}
            <IconButton icon="close" label="Tampilkan semua proyek" onClick={() => router.replace("/expenses")} />
          </span>
        </div>
      )}

      <ListPanel
        toolbar={
          <div className="flex w-full flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput label="Cari pengeluaran" placeholder="Cari keterangan, penerima, atau nomor" value={search} onChange={reset(setSearch)} />
              <DateRangePicker value={range} onChange={reset(setRange)} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Pos biaya"
                className="w-auto!"
                value={accountId ?? ""}
                onChange={(e) => reset(setAccountId)(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Semua pos biaya</option>
                {accounts.data
                  ?.filter((a) => a.type === "expense")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
              {expenses.data && (
                <p className="ml-auto text-sm text-ink-muted">
                  Total <span className="font-semibold text-ink tabular-nums">{formatRupiah(expenses.data.summary.total_amount)}</span>
                </p>
              )}
            </div>
          </div>
        }
      >
        {expenses.isPending ? (
          <TableSkeleton cols={6} />
        ) : expenses.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(expenses.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="Belum ada pengeluaran di sini"
            description="Catat setiap uang keluar, misalnya bensin, upah harian, atau beli material. Hubungkan ke proyek agar laba proyek terlihat."
            action={
              can("expenses.create") && (
                <ButtonLink href={newHref} variant="secondary">
                  <Icon name="plus" />
                  Catat pengeluaran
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
                    <Th>Tanggal</Th>
                    <Th>Keterangan</Th>
                    <Th>Pos biaya</Th>
                    <Th>Proyek</Th>
                    <Th className="text-right">Jumlah</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((expense, i) => (
                    <tr key={expense.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(expenses.data?.meta, i)} />
                      <Td className="whitespace-nowrap text-ink-muted">
                        {formatDate(expense.expense_date)}
                        <p className="text-xs text-ink-faint tabular-nums">{expense.expense_number}</p>
                      </Td>
                      <Td>
                        <p className="line-clamp-1 font-medium text-ink">{expense.description}</p>
                        <p className="text-xs text-ink-muted">
                          {expense.paid_to ? `${expense.paid_to} · ` : ""}dari {expense.cash_account?.name}
                        </p>
                      </Td>
                      <Td className="text-ink-muted">{expense.account?.name}</Td>
                      <Td className="text-ink-muted">
                        {expense.project ? (
                          <Link href={`/projects/${expense.project.id}`} className="hover:text-ink hover:underline">
                            {expense.project.project_number}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td className="text-right font-medium whitespace-nowrap text-ink tabular-nums">{formatRupiah(expense.amount)}</Td>
                      <Td className="text-right whitespace-nowrap">
                        <RowActions expense={expense} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((expense) => (
                <li key={expense.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="line-clamp-2 font-medium text-ink">{expense.description}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDate(expense.expense_date)} · {expense.account?.name}
                    </p>
                    {expense.project && <p className="text-xs text-ink-faint">{expense.project.name}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium text-ink tabular-nums">{formatRupiah(expense.amount)}</p>
                    <RowActions expense={expense} />
                  </div>
                </li>
              ))}
            </ul>

            {expenses.data && <Pagination meta={expenses.data.meta} noun="pengeluaran" onPage={setPage} />}
          </>
        )}
      </ListPanel>
    </>
  );
}

function RowActions({ expense }: { expense: Expense }) {
  const { can } = useSession();
  return (
    <span className="inline-flex">
      {expense.attachment && <IconButton icon="paperclip" label="Lihat lampiran" href={expense.attachment.url} />}
      <IconButton
        icon={can("expenses.update") ? "edit" : "eye"}
        label={can("expenses.update") ? "Ubah pengeluaran" : "Lihat pengeluaran"}
        href={`/expenses/${expense.id}`}
      />
    </span>
  );
}
