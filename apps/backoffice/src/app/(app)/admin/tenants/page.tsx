"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Dialog } from "@/components/ui/dialog";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { Pagination, rowNumber } from "@/components/ui/list";
import { adminApi, useAdminMutation, useAdminTenants } from "@/features/admin/api";
import { TenantStatusBadge } from "@/features/admin/tenant-status-badge";
import { ApiError } from "@/lib/api";
import { errorMessage, formatDate } from "@/lib/format";
import type { AdminTenant } from "@/lib/types";

export default function AdminTenantsPage() {
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<AdminTenant | null>(null);
  const [page, setPage] = useState(1);
  const tenants = useAdminTenants(search.trim(), page);
  const rows = tenants.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Daftar Usaha"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Icon name="plus" />
            Buat usaha
          </Button>
        }
      />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="border-b border-line p-3 sm:p-4">
          <label className="relative block max-w-sm">
            <span className="sr-only">Cari usaha</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input type="search" placeholder="Cari nama atau slug" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} className="pl-9" />
          </label>
        </div>

        {tenants.isPending ? (
          <TableSkeleton cols={5} />
        ) : tenants.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(tenants.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={search ? "Tidak ada usaha yang cocok" : "Belum ada usaha"}
            description={search ? "Coba kata kunci lain." : "Buat usaha pertama beserta akun Owner-nya."}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <ThNo />
                    <Th>Usaha</Th>
                    <Th>Jenis usaha</Th>
                    <Th>Anggota</Th>
                    <Th>Status</Th>
                    <Th>Dibuat</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((tenant, i) => (
                    <tr key={tenant.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(tenants.data?.meta, i)} />
                      <Td>
                        <Link href={`/admin/tenants/${tenant.id}`} className="font-medium text-ink hover:text-brand-600">
                          {tenant.name}
                        </Link>
                        <p className="text-xs text-ink-muted">{tenant.slug}</p>
                      </Td>
                      <Td className="text-ink-muted">{tenant.business_type ?? "—"}</Td>
                      <Td className="tabular">{tenant.members_count ?? 0}</Td>
                      <Td>
                        <TenantStatusBadge status={tenant.status} />
                      </Td>
                      <Td className="text-ink-muted">{formatDate(tenant.created_at)}</Td>
                      <Td className="text-right">
                        <TenantActions tenant={tenant} onToggle={setToggling} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((tenant) => (
                <li key={tenant.id} className="space-y-2.5 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/admin/tenants/${tenant.id}`} className="min-w-0">
                      <span className="block truncate font-medium text-ink">{tenant.name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {tenant.business_type ?? tenant.slug} · {tenant.members_count ?? 0} anggota
                      </span>
                    </Link>
                    <TenantStatusBadge status={tenant.status} />
                  </div>
                  <TenantActions tenant={tenant} onToggle={setToggling} />
                </li>
              ))}
            </ul>

            {tenants.data && <Pagination meta={tenants.data.meta} noun="usaha" onPage={setPage} />}
          </>
        )}
      </div>

      <CreateTenantDialog open={creating} onClose={() => setCreating(false)} />
      <ToggleStatusDialog tenant={toggling} onClose={() => setToggling(null)} />
    </>
  );
}

function TenantActions({ tenant, onToggle }: { tenant: AdminTenant; onToggle: (t: AdminTenant) => void }) {
  return (
    <div className="flex gap-1 md:justify-end">
      <IconButton icon="edit" label="Atur usaha" tone="brand" href={`/admin/tenants/${tenant.id}`} />
      {tenant.status === "active" ? (
        <IconButton icon="power" label="Nonaktifkan usaha" tone="danger" onClick={() => onToggle(tenant)} />
      ) : (
        <IconButton icon="checkCircle" label="Aktifkan kembali" tone="success" onClick={() => onToggle(tenant)} />
      )}
    </div>
  );
}

function ToggleStatusDialog({ tenant, onClose }: { tenant: AdminTenant | null; onClose: () => void }) {
  const toast = useToast();
  const suspend = tenant?.status === "active";
  const save = useAdminMutation((t: AdminTenant) => adminApi.updateTenant(t.id, { status: suspend ? "suspended" : "active" }));

  return (
    <Dialog
      open={tenant !== null}
      onClose={() => {
        save.reset();
        onClose();
      }}
      title={suspend ? `Nonaktifkan ${tenant?.name}?` : `Aktifkan kembali ${tenant?.name}?`}
      description={
        suspend
          ? "Anggota tidak bisa membuka usaha ini dan website-nya berhenti mengambil data. Semua data tetap tersimpan dan bisa diaktifkan lagi kapan saja."
          : "Anggota bisa membuka usaha ini lagi dan website-nya kembali terhubung."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant={suspend ? "danger" : "primary"}
            loading={save.isPending}
            onClick={() =>
              tenant &&
              save.mutate(tenant, {
                onSuccess: () => {
                  toast.success(suspend ? "Usaha dinonaktifkan" : "Usaha diaktifkan kembali", tenant.name);
                  onClose();
                },
              })
            }
          >
            {suspend ? "Ya, nonaktifkan" : "Ya, aktifkan"}
          </Button>
        </>
      }
    >
      {save.isError ? (
        <Alert tone="danger">{errorMessage(save.error)}</Alert>
      ) : (
        <p className="text-sm text-ink-muted">Perubahan ini tercatat di log aktivitas.</p>
      )}
    </Dialog>
  );
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function CreateTenantDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Buat usaha baru"
      description="Usaha langsung aktif dengan modul dasar, peran Owner dan Staff, serta akun Owner."
      size="lg"
    >
      {open && <CreateTenantForm onDone={onClose} />}
    </Dialog>
  );
}

function CreateTenantForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ name: "", slug: "", business_type: "", owner_email: "", owner_name: "", owner_password: "" });
  const [slugTouched, setSlugTouched] = useState(false);
  const create = useAdminMutation(() =>
    adminApi.createTenant({
      name: form.name,
      slug: form.slug,
      business_type: form.business_type || null,
      owner: { email: form.owner_email, name: form.owner_name || null, password: form.owner_password || null },
    }),
  );
  const error = create.error instanceof ApiError ? create.error : null;
  const fieldKeys = ["name", "slug", "business_type", "owner.email", "owner.name", "owner.password"];
  const generalError = create.isError && !fieldKeys.some((k) => error?.field(k)) ? errorMessage(create.error) : null;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate(undefined, {
          onSuccess: (result) => {
            toast.success("Usaha dibuat", `${result.data.name} siap dipakai beserta akun Owner-nya.`);
            onDone();
            router.push(`/admin/tenants/${result.data.id}`);
          },
        });
      }}
    >
      {generalError && <Alert tone="danger">{generalError}</Alert>}

      <fieldset className="space-y-4">
        <legend className="mb-3 text-sm font-semibold text-ink">Data usaha</legend>
        <Field label="Nama usaha" error={error?.field("name")}>
          {(p) => (
            <Input
              {...p}
              required
              value={form.name}
              placeholder="Contoh: Emod Bor"
              onChange={(e) => setForm({ ...form, name: e.target.value, slug: slugTouched ? form.slug : slugify(e.target.value) })}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Slug" error={error?.field("slug")} hint="Kode unik, huruf kecil dan tanda hubung.">
            {(p) => (
              <Input
                {...p}
                required
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Jenis usaha" error={error?.field("business_type")} hint="Opsional. Contoh: Jasa bor sumur.">
            {(p) => <Input {...p} value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} />}
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-line pt-5">
        <legend className="sr-only">Akun Owner</legend>
        <div>
          <p className="text-sm font-semibold text-ink">Akun Owner</p>
          <p className="text-xs text-ink-muted">Jika email sudah terdaftar, akun itu dipakai dan nama/password boleh dikosongkan.</p>
        </div>
        <Field label="Email owner" error={error?.field("owner.email")}>
          {(p) => (
            <Input
              {...p}
              type="email"
              required
              autoComplete="off"
              value={form.owner_email}
              onChange={(e) => setForm({ ...form, owner_email: e.target.value })}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama owner" error={error?.field("owner.name")}>
            {(p) => <Input {...p} value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} />}
          </Field>
          <Field label="Password awal" error={error?.field("owner.password")} hint="Minimal 8 karakter.">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={form.owner_password}
                onChange={(e) => setForm({ ...form, owner_password: e.target.value })}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" loading={create.isPending}>
          Buat usaha
        </Button>
      </div>
    </form>
  );
}
