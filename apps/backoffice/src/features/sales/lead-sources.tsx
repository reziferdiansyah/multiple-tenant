"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { LeadSource } from "@/lib/types";
import { useLeadSources } from "./api";

/**
 * Kelola sumber lead: tambah, ganti nama, aktif/nonaktif, hapus.
 * Sumber yang sudah dipakai customer hanya bisa dinonaktifkan (aturan API).
 */
export function LeadSourceManagerDialog({ open, onClose, canEdit }: { open: boolean; onClose: () => void; canEdit: boolean }) {
  const toast = useToast();
  const sources = useLeadSources(open);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);

  const create = useTenantMutation((api, value: string) => api.fetch("/backoffice/lead-sources", { method: "POST", body: { name: value } }));
  const update = useTenantMutation((api, input: { id: number; body: Partial<Pick<LeadSource, "name" | "is_active">> }) =>
    api.fetch(`/backoffice/lead-sources/${input.id}`, { method: "PATCH", body: input.body }),
  );
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/lead-sources/${id}`, { method: "DELETE" }));
  const fieldError = (error: unknown) => (error instanceof ApiError ? (error.field("name") ?? error.message) : error ? errorMessage(error) : undefined);

  return (
    <Dialog open={open} onClose={onClose} title="Sumber lead" description="Dari mana customer pertama kali mengenal usaha Anda. Dipakai untuk melihat promosi mana yang paling menghasilkan.">
      <div className="space-y-4">
        {canEdit && (
          <div className="space-y-1.5">
            <div className="flex gap-2">
              <Input
                aria-label="Nama sumber baru"
                placeholder="Contoh: Brosur, Spanduk"
                maxLength={100}
                value={name}
                aria-invalid={!!create.error}
                onChange={(e) => {
                  setName(e.target.value);
                  create.reset();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (name.trim()) create.mutate(name.trim(), { onSuccess: () => (toast.success("Sumber lead ditambahkan"), setName("")) });
                  }
                }}
              />
              <Button
                variant="secondary"
                loading={create.isPending}
                disabled={!name.trim()}
                onClick={() => create.mutate(name.trim(), { onSuccess: () => (toast.success("Sumber lead ditambahkan"), setName("")) })}
              >
                Tambah
              </Button>
            </div>
            {create.error && <p className="text-xs text-danger-600">{fieldError(create.error)}</p>}
          </div>
        )}

        {sources.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : sources.isError ? (
          <Alert tone="danger">{errorMessage(sources.error)}</Alert>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-[var(--radius-control)] border border-line">
            {sources.data.map((source) => (
              <li key={source.id} className="flex items-center gap-2 px-3 py-2">
                {editing?.id === source.id ? (
                  <div className="flex flex-1 items-center gap-2">
                    <Input
                      aria-label="Nama sumber"
                      autoFocus
                      maxLength={100}
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          update.mutate({ id: editing.id, body: { name: editing.name } }, { onSuccess: () => setEditing(null) });
                        }
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-8 max-sm:h-10"
                    />
                    <Button size="sm" loading={update.isPending} onClick={() => update.mutate({ id: editing.id, body: { name: editing.name } }, { onSuccess: () => setEditing(null) })}>
                      Simpan
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Batal
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className={source.is_active ? "truncate text-sm font-medium text-ink" : "truncate text-sm text-ink-muted"}>{source.name}</p>
                      <p className="text-xs text-ink-faint">{source.customers_count ?? 0} customer</p>
                    </div>
                    {!source.is_active && <Badge>Nonaktif</Badge>}
                    {canEdit && (
                      <>
                        <IconButton icon="edit" label="Ganti nama" onClick={() => (update.reset(), setEditing({ id: source.id, name: source.name }))} />
                        <IconButton
                          icon="power"
                          label={source.is_active ? "Nonaktifkan (sembunyikan dari pilihan)" : "Aktifkan lagi"}
                          onClick={() =>
                            update.mutate(
                              { id: source.id, body: { is_active: !source.is_active } },
                              { onSuccess: () => toast.success(source.is_active ? `${source.name} dinonaktifkan` : `${source.name} aktif lagi`) },
                            )
                          }
                        />
                        <IconButton
                          icon="trash"
                          tone="danger"
                          label={source.customers_count ? "Tidak bisa dihapus: sudah dipakai customer" : "Hapus sumber"}
                          disabled={!!source.customers_count}
                          onClick={() =>
                            remove.mutate(source.id, {
                              onSuccess: () => toast.success("Sumber lead dihapus"),
                              onError: (e) => toast.error("Sumber lead gagal dihapus", errorMessage(e)),
                            })
                          }
                        />
                      </>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {update.error && <p className="text-xs text-danger-600">{fieldError(update.error)}</p>}
      </div>
    </Dialog>
  );
}
