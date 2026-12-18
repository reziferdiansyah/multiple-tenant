"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { Category } from "@/lib/types";
import { type CategoryKind, useCategories } from "./api";

/**
 * Kelola kategori (portofolio atau artikel) dalam satu dialog: tambah, ganti nama, hapus.
 * Menghapus kategori tidak menghapus isinya; isinya menjadi tanpa kategori.
 */
export function CategoryManagerDialog({
  kind,
  open,
  onClose,
  itemLabel,
  canEdit,
}: {
  kind: CategoryKind;
  open: boolean;
  onClose: () => void;
  /** "portofolio" atau "artikel", untuk teks penjelasan. */
  itemLabel: string;
  canEdit: boolean;
}) {
  const toast = useToast();
  const categories = useCategories(kind);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);

  const create = useTenantMutation((api, value: string) => api.fetch(`/backoffice/${kind}`, { method: "POST", body: { name: value } }));
  const rename = useTenantMutation((api, input: { id: number; name: string }) => api.fetch(`/backoffice/${kind}/${input.id}`, { method: "PATCH", body: { name: input.name } }));
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/${kind}/${id}`, { method: "DELETE" }));

  const fieldError = (error: unknown) => (error instanceof ApiError ? (error.field("name") ?? error.message) : error ? errorMessage(error) : undefined);

  return (
    <Dialog open={open} onClose={onClose} title="Kategori" description={`Kelompokkan ${itemLabel} agar pengunjung mudah memilih.`}>
      <div className="space-y-4">
        {canEdit && (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim()) return;
              create.mutate(name.trim(), {
                onSuccess: () => {
                  toast.success("Kategori ditambahkan");
                  setName("");
                },
              });
            }}
          >
            <Input
              aria-label="Nama kategori baru"
              placeholder="Nama kategori baru"
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                create.reset();
              }}
              aria-invalid={!!create.error}
            />
            <Button type="submit" variant="secondary" loading={create.isPending} disabled={!name.trim()}>
              Tambah
            </Button>
          </form>
        )}
        {create.error && <p className="-mt-2 text-xs text-danger-600">{fieldError(create.error)}</p>}

        {categories.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : categories.isError ? (
          <Alert tone="danger">{errorMessage(categories.error)}</Alert>
        ) : categories.data.length === 0 ? (
          <p className="rounded-[var(--radius-control)] border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">Belum ada kategori.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
            {categories.data.map((category) => (
              <li key={category.id} className="flex items-center gap-2 px-3 py-2">
                {editing?.id === category.id ? (
                  <form
                    className="flex flex-1 items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      rename.mutate(editing, {
                        onSuccess: () => {
                          toast.success("Nama kategori diubah");
                          setEditing(null);
                        },
                      });
                    }}
                  >
                    <Input
                      aria-label="Nama kategori"
                      autoFocus
                      maxLength={100}
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      className="h-8 max-sm:h-10"
                    />
                    <Button type="submit" size="sm" loading={rename.isPending}>
                      Simpan
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Batal
                    </Button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{category.name}</p>
                      <p className="text-xs text-ink-faint">
                        {category.items_count ?? 0} {itemLabel}
                      </p>
                    </div>
                    {canEdit && (
                      <>
                        <IconButton
                          icon="edit"
                          label="Ganti nama"
                          onClick={() => {
                            rename.reset();
                            setEditing({ id: category.id, name: category.name });
                          }}
                        />
                        <IconButton icon="trash" tone="danger" label="Hapus kategori" onClick={() => setRemoving(category)} />
                      </>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {rename.error && <p className="text-xs text-danger-600">{fieldError(rename.error)}</p>}

        {removing && (
          <div className="space-y-3 rounded-[var(--radius-control)] border border-danger-600/20 bg-danger-50 p-3">
            <p className="text-sm text-ink">
              Hapus kategori <strong>{removing.name}</strong>? {removing.items_count ? `${removing.items_count} ${itemLabel} di dalamnya tetap ada, hanya tanpa kategori.` : ""}
            </p>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                Batal
              </Button>
              <Button
                size="sm"
                variant="danger"
                loading={remove.isPending}
                onClick={() =>
                  remove.mutate(removing.id, {
                    onSuccess: () => {
                      toast.success("Kategori dihapus");
                      setRemoving(null);
                    },
                    onError: (e) => toast.error("Kategori gagal dihapus", errorMessage(e)),
                  })
                }
              >
                Hapus kategori
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
