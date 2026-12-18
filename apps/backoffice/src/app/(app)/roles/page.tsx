"use client";

import Link from "next/link";
import { RequirePermission } from "@/components/layout/require-permission";
import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge, PageHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useRoles } from "@/features/access/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";

export default function RolesPage() {
  return (
    <RequirePermission permission="roles.view">
      <Roles />
    </RequirePermission>
  );
}

function Roles() {
  const { can } = useSession();
  const roles = useRoles();

  return (
    <>
      <PageHeader
        title="Peran & Hak Akses"
        description="Setiap anggota punya peran. Peran menentukan menu apa saja yang boleh dibuka dan diubah."
        actions={
          can("roles.create") && (
            <ButtonLink href="/roles/new">
              <Icon name="plus" />
              Buat peran
            </ButtonLink>
          )
        }
      />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        {roles.isPending ? (
          <TableSkeleton rows={3} cols={3} />
        ) : roles.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(roles.error)}</Alert>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {roles.data.map((role) => (
              <li key={role.id}>
                <Link href={`/roles/${role.id}`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-panel/60">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-panel text-ink-muted">
                    <Icon name="shield" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{role.name}</span>
                      {role.is_owner ? <Badge tone="brand">Akses penuh</Badge> : role.is_system && <Badge>Bawaan</Badge>}
                    </span>
                    <span className="mt-0.5 block text-sm text-ink-muted">
                      {role.is_owner ? "Semua menu" : `${role.permissions?.length ?? 0} hak akses`} · {role.members_count ?? 0} anggota
                    </span>
                  </span>
                  <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
