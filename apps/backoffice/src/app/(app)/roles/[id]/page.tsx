"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { useToast } from "@/components/ui/toast";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert, PageHeader } from "@/components/ui/feedback";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissionGroups, useRole, useTenantMutation } from "@/features/access/api";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { PermissionGroup, Role } from "@/lib/types";

/** /roles/new untuk membuat peran, /roles/{id} untuk melihat dan mengubah. */
export default function RoleEditorPage() {
  return (
    <RequirePermission permission="roles.view">
      <RoleEditorLoader />
    </RequirePermission>
  );
}

function RoleEditorLoader() {
  const params = useParams<{ id: string }>();
  const isNew = params.id === "new";
  const role = useRole(isNew ? null : Number(params.id));
  const groups = usePermissionGroups();

  if ((!isNew && role.isPending) || groups.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (role.isError || groups.isError) {
    return <Alert tone="danger">{errorMessage(role.error ?? groups.error)}</Alert>;
  }

  return <RoleEditor key={role.data?.id ?? "new"} role={isNew ? null : role.data!} groups={groups.data} />;
}

function RoleEditor({ role, groups }: { role: Role | null; groups: PermissionGroup[] }) {
  const router = useRouter();
  const toast = useToast();
  const { can } = useSession();
  const [name, setName] = useState(role?.name ?? "");
  const [selected, setSelected] = useState<string[]>(role?.permissions ?? []);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const readOnly = role?.is_owner || !can(role ? "roles.update" : "roles.create");

  const save = useTenantMutation((api, input: { name: string; permissions: string[] }) =>
    role
      ? api.fetch<{ data: Role }>(`/backoffice/roles/${role.id}`, {
          method: "PATCH",
          body: role.is_system ? { permissions: input.permissions } : input,
        })
      : api.fetch<{ data: Role }>("/backoffice/roles", { method: "POST", body: input }),
  );
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/roles/${id}`, { method: "DELETE" }));

  const error = save.error instanceof ApiError ? save.error : null;

  function toggle(slug: string) {
    setSelected((s) => (s.includes(slug) ? s.filter((p) => p !== slug) : [...s, slug]));
  }

  function toggleGroup(group: PermissionGroup, checked: boolean) {
    const slugs = group.permissions.map((p) => p.slug);
    setSelected((s) => (checked ? Array.from(new Set([...s, ...slugs])) : s.filter((p) => !slugs.includes(p))));
  }

  return (
    <>
      <PageHeader
        backHref="/roles"
        title={role ? role.name : "Buat peran baru"}
        description={
          role?.is_owner
            ? "Owner selalu bisa membuka semua menu yang aktif di usaha ini. Peran ini tidak bisa diubah."
            : "Centang menu yang boleh dibuka dan diubah oleh anggota dengan peran ini."
        }
        actions={
          role && !role.is_system && can("roles.delete") && (
            <Button variant="dangerGhost" onClick={() => setConfirmDelete(true)}>
              Hapus peran
            </Button>
          )
        }
      />

      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            { name, permissions: selected },
            {
              onSuccess: (result) => {
                toast.success(role ? "Peran disimpan" : "Peran dibuat", "Hak akses anggota dengan peran ini langsung diperbarui.");
                if (!role) router.replace(`/roles/${result.data.id}`);
              },
            },
          );
        }}
      >
        {save.isError && !error?.field("name") && <Alert tone="danger">{error?.field("role") ?? errorMessage(save.error)}</Alert>}

        <div className="max-w-md">
          <Field
            label="Nama peran"
            error={error?.field("name")}
            hint={role?.is_system ? "Nama peran bawaan tidak bisa diubah." : "Contoh: Admin Keuangan, Staf Lapangan."}
          >
            {(p) => <Input {...p} required value={name} disabled={readOnly || role?.is_system} onChange={(e) => setName(e.target.value)} />}
          </Field>
        </div>

        <section aria-labelledby="perm-title" className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
          <div className="border-b border-line px-5 py-3.5">
            <h2 id="perm-title" className="text-sm font-semibold text-ink">
              Hak akses
            </h2>
            <p className="text-sm text-ink-muted">
              {role?.is_owner ? "Semua hak akses berikut otomatis dimiliki Owner." : `${selected.length} dipilih`}
            </p>
          </div>
          <div className="divide-y divide-line">
            {groups.map((group) => {
              const slugs = group.permissions.map((p) => p.slug);
              const all = role?.is_owner || slugs.every((s) => selected.includes(s));
              return (
                <fieldset key={group.slug} className="px-5 py-4">
                  <legend className="sr-only">{group.name}</legend>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="font-medium text-ink">{group.name}</p>
                    {!readOnly && (
                      <button type="button" className="text-sm font-medium text-brand-600 hover:underline" onClick={() => toggleGroup(group, !all)}>
                        {all ? "Kosongkan" : "Pilih semua"}
                      </button>
                    )}
                  </div>
                  <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                    {group.permissions.map((permission) => (
                      <Checkbox
                        key={permission.slug}
                        label={permission.name}
                        checked={role?.is_owner || selected.includes(permission.slug)}
                        disabled={readOnly}
                        onChange={() => toggle(permission.slug)}
                      />
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </section>

        {!readOnly && (
          <div className="flex justify-end gap-2">
            <ButtonLink href="/roles" variant="secondary">
              Batal
            </ButtonLink>
            <Button type="submit" loading={save.isPending}>
              {role ? "Simpan perubahan" : "Buat peran"}
            </Button>
          </div>
        )}
      </form>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Hapus peran ini?"
        description="Peran hanya bisa dihapus jika tidak ada anggota yang memakainya."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                role &&
                remove.mutate(role.id, {
                  onSuccess: () => {
                    toast.success("Peran dihapus", `Peran ${role.name} sudah tidak ada.`);
                    router.replace("/roles");
                  },
                })
              }
            >
              Ya, hapus
            </Button>
          </>
        }
      >
        {remove.isError ? (
          <Alert tone="danger">{remove.error instanceof ApiError ? remove.error.field("role") ?? remove.error.message : errorMessage(remove.error)}</Alert>
        ) : (
          <p className="text-sm text-ink-muted">Tindakan ini tercatat di log aktivitas.</p>
        )}
      </Dialog>
    </>
  );
}
