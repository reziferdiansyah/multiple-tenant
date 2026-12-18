"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Select } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { ListPanel, Pagination, rowNumber, SearchInput, SegmentedFilter } from "@/components/ui/list";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { CONTACT_CHANNELS, CUSTOMER_STATUS, useCustomers, useLeadSources, whatsappUrl } from "@/features/sales/api";
import { LeadSourceManagerDialog } from "@/features/sales/lead-sources";
import { CustomerStatusBadge } from "@/features/sales/status";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Customer, CustomerStatus } from "@/lib/types";

const statusFilters: { value: "" | CustomerStatus; label: string }[] = [
  { value: "", label: "Semua" },
  ...(Object.keys(CUSTOMER_STATUS) as CustomerStatus[]).map((value) => ({ value, label: CUSTOMER_STATUS[value].label })),
];

export default function CustomersPage() {
  return (
    <RequirePermission permission="customers.view">
      <Customers />
    </RequirePermission>
  );
}

function Customers() {
  const { can } = useSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | CustomerStatus>("");
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [managing, setManaging] = useState(false);
  const [removing, setRemoving] = useState<Customer | null>(null);
  const sources = useLeadSources();
  const customers = useCustomers({ search: search.trim(), status, leadSourceId: sourceId, page });
  const rows = customers.data?.data ?? [];
  const filtered = search.trim() !== "" || status !== "" || sourceId !== null;

  return (
    <>
      <PageHeader
        title="Customer"
        actions={
          <>
            <Button variant="secondary" onClick={() => setManaging(true)}>
              <Icon name="tag" />
              Sumber lead
            </Button>
            {can("customers.create") && (
              <ButtonLink href="/customers/new">
                <Icon name="plus" />
                Tambah customer
              </ButtonLink>
            )}
          </>
        }
      />

      <ListPanel
        toolbar={
          <>
            <SearchInput label="Cari customer" placeholder="Cari nama, nomor, atau telepon" value={search} onChange={(v) => (setSearch(v), setPage(1))} />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                aria-label="Sumber lead"
                className="sm:w-44"
                value={sourceId ?? ""}
                onChange={(e) => (setSourceId(e.target.value ? Number(e.target.value) : null), setPage(1))}
              >
                <option value="">Semua sumber</option>
                {sources.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <SegmentedFilter label="Status customer" options={statusFilters} value={status} onChange={(v) => (setStatus(v), setPage(1))} />
            </div>
          </>
        }
      >
        {customers.isPending ? (
          <TableSkeleton cols={6} />
        ) : customers.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(customers.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada customer yang cocok" : "Belum ada customer"}
            description={
              filtered ? "Coba kata kunci, sumber, atau status lain." : "Catat setiap orang yang bertanya, supaya tidak ada calon customer yang terlewat."
            }
            action={
              !filtered &&
              can("customers.create") && (
                <ButtonLink href="/customers/new" variant="secondary">
                  <Icon name="plus" />
                  Tambah customer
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
                    <Th>Nama</Th>
                    <Th>Kontak</Th>
                    <Th>Sumber lead</Th>
                    <Th>Status</Th>
                    <Th>Ditambahkan</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((customer, i) => (
                    <tr key={customer.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(customers.data?.meta, i)} />
                      <Td>
                        <p className="font-medium text-ink">{customer.name}</p>
                        <p className="text-xs text-ink-muted tabular-nums">{[customer.customer_number, customer.company_name].filter(Boolean).join(" · ")}</p>
                      </Td>
                      <Td className="text-ink-muted tabular-nums">
                        {customer.whatsapp ?? customer.phone ?? customer.email ?? "—"}
                        {customer.contact_channel && <p className="text-xs text-ink-faint">via {CONTACT_CHANNELS[customer.contact_channel]}</p>}
                      </Td>
                      <Td className="text-ink-muted">{customer.lead_source?.name ?? "—"}</Td>
                      <Td>
                        <CustomerStatusBadge status={customer.status} />
                      </Td>
                      <Td className="whitespace-nowrap text-ink-muted">{formatDate(customer.created_at)}</Td>
                      <Td className="text-right">
                        <Actions customer={customer} onRemove={setRemoving} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((customer) => (
                <li key={customer.id} className="space-y-2 px-4 py-3.5">
                  <div>
                    <p className="font-medium text-ink">{customer.name}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {[customer.customer_number, customer.whatsapp ?? customer.phone, customer.lead_source?.name].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <CustomerStatusBadge status={customer.status} />
                    <Actions customer={customer} onRemove={setRemoving} />
                  </div>
                </li>
              ))}
            </ul>

            {customers.data && <Pagination meta={customers.data.meta} noun="customer" onPage={setPage} />}
          </>
        )}
      </ListPanel>

      <LeadSourceManagerDialog open={managing} onClose={() => setManaging(false)} canEdit={can("lead_sources.manage")} />
      <DeleteCustomerDialog customer={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

function Actions({ customer, onRemove }: { customer: Customer; onRemove: (c: Customer) => void }) {
  const { can } = useSession();
  const wa = whatsappUrl(customer.whatsapp);
  return (
    <div className="inline-flex items-center">
      {wa && <IconButton icon="messageCircle" label={`Chat WhatsApp ${customer.name}`} href={wa} />}
      <IconButton icon="edit" label={can("customers.update") ? "Ubah customer" : "Lihat customer"} href={`/customers/${customer.id}`} />
      {can("customers.delete") && <IconButton icon="trash" tone="danger" label="Hapus customer" onClick={() => onRemove(customer)} />}
    </div>
  );
}

function DeleteCustomerDialog({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const toast = useToast();
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/customers/${id}`, { method: "DELETE" }));

  return (
    <Dialog
      open={customer !== null}
      onClose={() => (remove.reset(), onClose())}
      title="Hapus customer ini?"
      description={customer ? `${customer.name} · ${customer.customer_number}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={() => (remove.reset(), onClose())}>
            Batal
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              customer &&
              remove.mutate(customer.id, {
                onSuccess: () => {
                  toast.success("Customer dihapus");
                  onClose();
                },
              })
            }
          >
            Hapus customer
          </Button>
        </>
      }
    >
      {remove.isError ? (
        <Alert tone="danger">{errorMessage(remove.error)}</Alert>
      ) : (
        <p className="text-sm text-ink-muted">
          Hanya customer tanpa penawaran dan proyek yang bisa dihapus. Jika sudah tidak dilayani, ubah statusnya menjadi Tidak aktif.
        </p>
      )}
    </Dialog>
  );
}
