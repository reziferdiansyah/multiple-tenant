"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { formatFileSize, useMediaLibrary } from "@/features/website/api";
import { MediaThumb, UploadDropzone } from "@/features/website/media";
import { ApiError } from "@/lib/api";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Media } from "@/lib/types";

const filters = [
  { value: "", label: "Semua" },
  { value: "image", label: "Gambar" },
  { value: "document", label: "Dokumen" },
] as const;

export default function MediaPage() {
  return (
    <RequirePermission permission="media.view">
      <MediaLibrary />
    </RequirePermission>
  );
}

function MediaLibrary() {
  const { can } = useSession();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"" | "image" | "document">("");
  const [editing, setEditing] = useState<Media | null>(null);
  const [removing, setRemoving] = useState<Media | null>(null);
  const library = useMediaLibrary(search.trim(), type);
  const items = library.data?.data ?? [];

  return (
    <>
      <PageHeader title="Media" description="Foto dan file untuk website. Upload sekali, pakai di profil, layanan, dan SEO." />

      {can("media.upload") && (
        <div className="mb-4">
          <UploadDropzone />
        </div>
      )}

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <label className="relative block w-full sm:max-w-sm">
            <span className="sr-only">Cari media</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input type="search" placeholder="Cari nama file atau teks alternatif" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </label>
          <div role="group" aria-label="Jenis file" className="inline-flex rounded-[var(--radius-control)] border border-line bg-canvas p-0.5">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={type === f.value}
                onClick={() => setType(f.value)}
                className={cn(
                  "h-8 flex-1 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 text-sm transition-colors max-sm:h-9",
                  type === f.value ? "bg-surface font-medium text-ink shadow-[var(--shadow-raised)]" : "text-ink-muted hover:text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 sm:p-4">
          {library.isPending ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }, (_, i) => (
                <Skeleton key={i} className="aspect-[4/3] w-full" />
              ))}
            </div>
          ) : library.isError ? (
            <Alert tone="danger">{errorMessage(library.error)}</Alert>
          ) : items.length === 0 ? (
            <EmptyState
              title={search || type ? "Tidak ada file yang cocok" : "Belum ada file"}
              description={search || type ? "Coba kata kunci atau jenis file lain." : "Upload logo, foto layanan, dan foto hasil kerja Anda di atas."}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((media) => (
                <li key={media.id} className="group overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface">
                  <a href={media.url} target="_blank" rel="noreferrer" className="block" aria-label={`Buka ${media.file_name}`}>
                    <MediaThumb media={media} className="aspect-[4/3] w-full" />
                  </a>
                  <div className="flex items-start gap-1 border-t border-line p-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink" title={media.file_name}>
                        {media.file_name}
                      </p>
                      <p className="truncate text-xs text-ink-faint">
                        {media.width ? `${media.width}×${media.height} · ` : ""}
                        {formatFileSize(media.file_size)}
                      </p>
                      {media.is_image && !media.alt_text && <p className="mt-1 text-xs text-warning-600">Belum ada teks alternatif</p>}
                    </div>
                    <div className="-mr-1 flex shrink-0">
                      {can("media.update") && <IconButton icon="edit" label="Ubah keterangan" onClick={() => setEditing(media)} />}
                      {can("media.delete") && <IconButton icon="trash" tone="danger" label="Hapus file" onClick={() => setRemoving(media)} />}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <EditMediaDialog media={editing} onClose={() => setEditing(null)} />
      <DeleteMediaDialog media={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

function EditMediaDialog({ media, onClose }: { media: Media | null; onClose: () => void }) {
  return (
    <Dialog open={media !== null} onClose={onClose} title="Ubah keterangan file" description={media?.file_name}>
      {media && <EditMediaForm key={media.id} media={media} onClose={onClose} />}
    </Dialog>
  );
}

function EditMediaForm({ media, onClose }: { media: Media; onClose: () => void }) {
  const toast = useToast();
  const [alt, setAlt] = useState(media.alt_text ?? "");
  const save = useTenantMutation((api, alt_text: string) =>
    api.fetch(`/backoffice/media/${media.id}`, { method: "PATCH", body: { alt_text: alt_text.trim() || null } }),
  );
  const error = save.error instanceof ApiError ? save.error : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(alt, {
          onSuccess: () => {
            toast.success("Keterangan file disimpan");
            onClose();
          },
        });
      }}
      className="space-y-4"
    >
      {media.is_image && (
        <div className="overflow-hidden rounded-[var(--radius-control)] border border-line">
          <MediaThumb media={media} className="max-h-56 w-full object-contain" />
        </div>
      )}
      <Field label="Teks alternatif" error={error?.field("alt_text")} hint="Jelaskan isi gambar, misalnya: Tim sedang mengebor sumur di Cibinong. Dibaca Google dan pembaca layar.">
        {(props) => <Input {...props} value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={255} autoFocus />}
      </Field>
      {error && !error.field("alt_text") && <Alert tone="danger">{error.message}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" loading={save.isPending}>
          Simpan
        </Button>
      </div>
    </form>
  );
}

function DeleteMediaDialog({ media, onClose }: { media: Media | null; onClose: () => void }) {
  const toast = useToast();
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/media/${id}`, { method: "DELETE" }));

  return (
    <Dialog
      open={media !== null}
      onClose={onClose}
      title="Hapus file ini?"
      description={media ? `${media.file_name} · diunggah ${formatDate(media.created_at)}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              media &&
              remove.mutate(media.id, {
                onSuccess: () => {
                  toast.success("File dihapus");
                  onClose();
                },
                onError: (error) => toast.error("File gagal dihapus", errorMessage(error)),
              })
            }
          >
            Hapus file
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">File tidak bisa dipilih lagi. Jika masih dipakai di halaman website, gambar itu akan hilang dari halaman tersebut.</p>
    </Dialog>
  );
}
