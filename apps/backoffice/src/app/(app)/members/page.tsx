"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/form";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { Pagination, rowNumber } from "@/components/ui/list";
import { useMembers } from "@/features/access/api";
import { MemberDialog, RemoveMemberDialog } from "@/features/access/member-dialogs";
import { errorMessage, formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Member } from "@/lib/types";

export default function MembersPage() {
  return (
    <RequirePermission permission="users.view">
      <Members />
    </RequirePermission>
  );
}

function Members() {
  const { can, me } = useSession();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Member | "new" | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [page, setPage] = useState(1);
  const members = useMembers(search.trim(), page);
  const rows = members.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Anggota Tim"
        actions={
          can("users.create") && (
            <Button onClick={() => setEditing("new")}>
              <Icon name="plus" />
              Tambah anggota
            </Button>
          )
        }
      />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="border-b border-line p-3 sm:p-4">
          <label className="relative block max-w-sm">
            <span className="sr-only">Cari anggota</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input type="search" placeholder="Cari nama atau email" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} className="pl-9" />
          </label>
        </div>

        {members.isPending ? (
          <TableSkeleton cols={5} />
        ) : members.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(members.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={search ? "Tidak ada anggota yang cocok" : "Belum ada anggota lain"}
            description={search ? "Coba kata kunci lain." : "Tambahkan staf agar mereka bisa ikut mengelola usaha ini."}
          />
        ) : (
          <>
            {/* Desktop: tabel */}
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <ThNo />
                    <Th>Nama</Th>
                    <Th>Peran</Th>
                    <Th>Status</Th>
                    <Th>Terakhir masuk</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((member, i) => (
                    <tr key={member.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(members.data?.meta, i)} />
                      <Td>
                        <p className="font-medium">
                          {member.user.name}
                          {member.user.id === me?.user.id && <span className="ml-1.5 text-xs font-normal text-ink-faint">(Anda)</span>}
                        </p>
                        <p className="text-xs text-ink-muted">{member.user.email}</p>
                      </Td>
                      <Td>
                        <RoleList member={member} />
                      </Td>
                      <Td>
                        <StatusBadge status={member.status} />
                      </Td>
                      <Td className="text-ink-muted">{formatDateTime(member.user.last_login_at)}</Td>
                      <Td className="text-right">
                        <MemberActions member={member} onEdit={setEditing} onRemove={setRemoving} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            {/* HP: daftar bertumpuk */}
            <ul className="divide-y divide-line md:hidden">
              {rows.map((member) => (
                <li key={member.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{member.user.name}</p>
                      <p className="truncate text-xs text-ink-muted">{member.user.email}</p>
                    </div>
                    <StatusBadge status={member.status} />
                  </div>
                  <RoleList member={member} />
                  <MemberActions member={member} onEdit={setEditing} onRemove={setRemoving} />
                </li>
              ))}
            </ul>

            {members.data && <Pagination meta={members.data.meta} noun="anggota" onPage={setPage} />}
          </>
        )}
      </div>

      <MemberDialog member={editing} onClose={() => setEditing(null)} />
      <RemoveMemberDialog member={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

function RoleList({ member }: { member: Member }) {
  return (
    <div className="flex flex-wrap gap-1">
      {member.roles.map((role) => (
        <Badge key={role.id} tone={role.slug === "owner" ? "brand" : "neutral"}>
          {role.name}
        </Badge>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: Member["status"] }) {
  return status === "active" ? <Badge tone="success">Aktif</Badge> : <Badge tone="neutral">Nonaktif</Badge>;
}

function MemberActions({ member, onEdit, onRemove }: { member: Member; onEdit: (m: Member) => void; onRemove: (m: Member) => void }) {
  const { can, me } = useSession();
  const isSelf = member.user.id === me?.user.id;

  if (isSelf && !me?.user.is_super_admin) return null;

  return (
    <div className="flex gap-1 md:justify-end">
      {can("users.update") && <IconButton icon="edit" label="Ubah peran & status" tone="brand" onClick={() => onEdit(member)} />}
      {can("users.delete") && !isSelf && <IconButton icon="userX" label="Keluarkan dari tim" tone="danger" onClick={() => onRemove(member)} />}
    </div>
  );
}
