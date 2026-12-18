"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Media } from "@/lib/types";
import { ACCEPTED_UPLOADS, useMediaLibrary } from "./api";

/** Upload satu atau beberapa file ke pustaka media; pesan error per file dirangkum. */
export function useUploadMedia() {
  const toast = useToast();
  const mutation = useTenantMutation(async (api, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append("files[]", file));
    return (await api.fetch<{ data: Media[] }>("/backoffice/media", { method: "POST", body: form })).data;
  });

  async function upload(files: File[]): Promise<Media[]> {
    if (files.length === 0) return [];
    try {
      const media = await mutation.mutateAsync(files);
      toast.success(media.length === 1 ? "File berhasil diunggah" : `${media.length} file berhasil diunggah`);
      return media;
    } catch (error) {
      const first = error instanceof ApiError ? Object.values(error.errors ?? {})[0]?.[0] : null;
      toast.error("Upload gagal", first ?? errorMessage(error));
      return [];
    }
  }

  return { upload, isUploading: mutation.isPending };
}

/** Area tarik-dan-lepas + tombol pilih file. */
export function UploadDropzone({ onUploaded, compact = false }: { onUploaded?: (media: Media[]) => void; compact?: boolean }) {
  const { upload, isUploading } = useUploadMedia();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  async function handle(files: FileList | null) {
    const media = await upload(Array.from(files ?? []));
    if (media.length) onUploaded?.(media);
    if (input.current) input.current.value = "";
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        handle(event.dataTransfer.files);
      }}
      className={cn(
        "flex items-center gap-4 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-canvas transition-colors",
        compact ? "px-4 py-3" : "flex-col justify-center px-6 py-8 text-center sm:flex-row sm:text-left",
        dragging && "border-brand-500 bg-brand-50",
      )}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-muted">
        <Icon name="upload" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{dragging ? "Lepaskan file di sini" : "Tarik file ke sini atau pilih dari perangkat"}</p>
        <p className="text-xs text-ink-muted">JPG, PNG, WEBP, GIF, ICO, atau PDF. Maksimal 10 MB per file, 20 file sekaligus.</p>
      </div>
      <input ref={input} type="file" multiple accept={ACCEPTED_UPLOADS} className="sr-only" onChange={(event) => handle(event.target.files)} tabIndex={-1} />
      <Button variant="secondary" size="sm" loading={isUploading} onClick={() => input.current?.click()}>
        Pilih file
      </Button>
    </div>
  );
}

export function MediaThumb({ media, className }: { media: Media; className?: string }) {
  if (!media.is_image) {
    return (
      <div className={cn("grid place-items-center bg-panel text-ink-muted", className)}>
        <Icon name="file" className="h-6 w-6" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- file milik tenant dari domain API, ukuran bebas
  return <img src={media.url} alt={media.alt_text ?? ""} loading="lazy" className={cn("bg-panel object-cover", className)} />;
}

/** Dialog memilih gambar dari pustaka media, bisa sekalian upload baru. */
export function MediaPickerDialog({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (media: Media) => void }) {
  const [search, setSearch] = useState("");
  const library = useMediaLibrary(search, "image");
  const { can } = useSession();

  function choose(media: Media) {
    onSelect(media);
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title="Pilih gambar" description="Klik gambar untuk memakainya." size="xl">
      <div className="space-y-4">
        {can("media.upload") && <UploadDropzone compact onUploaded={(media) => media[0]?.is_image && choose(media[0])} />}
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama file atau teks alternatif" className="pl-9" aria-label="Cari gambar" />
        </div>
        {library.isError ? (
          <Alert tone="danger">{errorMessage(library.error)}</Alert>
        ) : library.isPending ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="aspect-square w-full" />
            ))}
          </div>
        ) : library.data.data.length === 0 ? (
          <EmptyState title={search ? "Gambar tidak ditemukan" : "Belum ada gambar"} description={search ? "Coba kata kunci lain." : "Upload gambar pertama di atas."} />
        ) : (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {library.data.data.map((media) => (
              <li key={media.id}>
                <button
                  type="button"
                  onClick={() => choose(media)}
                  className="group block w-full cursor-pointer overflow-hidden rounded-[var(--radius-control)] border border-line text-left transition-colors hover:border-brand-500 focus-visible:border-brand-500"
                >
                  <MediaThumb media={media} className="aspect-square w-full transition-transform duration-200 group-hover:scale-[1.03]" />
                  <span className="block truncate border-t border-line px-2 py-1.5 text-xs text-ink-muted">{media.file_name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

/** Field form untuk satu gambar: pratinjau + Pilih/Ganti/Hapus. */
export function MediaField({
  label,
  hint,
  media,
  onChange,
  error,
  disabled,
  aspect = "landscape",
}: {
  label: string;
  hint?: string;
  media: Media | null;
  onChange: (media: Media | null) => void;
  error?: string;
  disabled?: boolean;
  aspect?: "square" | "landscape";
}) {
  const [picking, setPicking] = useState(false);

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-ink">{label}</p>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "shrink-0 overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas",
            aspect === "square" ? "h-16 w-16" : "h-16 w-28",
          )}
        >
          {media ? (
            <MediaThumb media={media} className="h-full w-full" />
          ) : (
            <div className="grid h-full w-full place-items-center text-ink-faint">
              <Icon name="image" className="h-5 w-5" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={() => setPicking(true)}>
            {media ? "Ganti" : "Pilih gambar"}
          </Button>
          {media && (
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => onChange(null)}>
              Hapus
            </Button>
          )}
        </div>
      </div>
      {error ? <p className="text-xs text-danger-600">{error}</p> : hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
      <MediaPickerDialog open={picking} onClose={() => setPicking(false)} onSelect={onChange} />
    </div>
  );
}
