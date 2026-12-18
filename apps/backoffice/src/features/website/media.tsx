"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { GalleryItem, Media } from "@/lib/types";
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

/**
 * Dialog memilih gambar dari pustaka media, bisa sekalian upload baru.
 * Mode multiple: klik untuk menandai beberapa gambar, lalu Tambahkan.
 */
export function MediaPickerDialog({
  open,
  onClose,
  onSelect,
  multiple = false,
  onSelectMany,
}: {
  open: boolean;
  onClose: () => void;
  onSelect?: (media: Media) => void;
  multiple?: boolean;
  onSelectMany?: (media: Media[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Media[]>([]);
  const library = useMediaLibrary(search, "image");
  const { can } = useSession();

  function close() {
    setPicked([]);
    onClose();
  }

  function choose(media: Media) {
    if (multiple) {
      setPicked((list) => (list.some((m) => m.id === media.id) ? list.filter((m) => m.id !== media.id) : [...list, media]));
      return;
    }
    onSelect?.(media);
    close();
  }

  function onUploaded(media: Media[]) {
    const images = media.filter((m) => m.is_image);
    if (multiple) setPicked((list) => [...list, ...images]);
    else if (images[0]) choose(images[0]);
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={multiple ? "Pilih foto" : "Pilih gambar"}
      description={multiple ? "Klik foto untuk menandai, bisa lebih dari satu." : "Klik gambar untuk memakainya."}
      size="xl"
      footer={
        multiple && (
          <>
            <Button variant="ghost" onClick={close}>
              Batal
            </Button>
            <Button
              disabled={picked.length === 0}
              onClick={() => {
                onSelectMany?.(picked);
                close();
              }}
            >
              {picked.length ? `Tambahkan ${picked.length} foto` : "Tambahkan"}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {can("media.upload") && <UploadDropzone compact onUploaded={onUploaded} />}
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
            {library.data.data.map((media) => {
              const order = picked.findIndex((m) => m.id === media.id);
              return (
                <li key={media.id}>
                  <button
                    type="button"
                    onClick={() => choose(media)}
                    aria-pressed={multiple ? order >= 0 : undefined}
                    className={cn(
                      "group relative block w-full cursor-pointer overflow-hidden rounded-[var(--radius-control)] border text-left transition-colors hover:border-brand-500 focus-visible:border-brand-500",
                      order >= 0 ? "border-brand-500 ring-2 ring-brand-100" : "border-line",
                    )}
                  >
                    <MediaThumb media={media} className="aspect-square w-full transition-transform duration-200 group-hover:scale-[1.03]" />
                    {order >= 0 && (
                      <span className="absolute top-1.5 right-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-on-accent tabular-nums">
                        {order + 1}
                      </span>
                    )}
                    <span className="block truncate border-t border-line px-2 py-1.5 text-xs text-ink-muted">{media.file_name}</span>
                  </button>
                </li>
              );
            })}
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

/** Galeri foto: tambah banyak sekaligus, keterangan per foto, ubah urutan, hapus. */
export function GalleryField({
  items,
  onChange,
  max = 50,
  error,
  disabled,
}: {
  items: GalleryItem[];
  onChange: (items: GalleryItem[]) => void;
  max?: number;
  error?: string;
  disabled?: boolean;
}) {
  const [picking, setPicking] = useState(false);

  function move(index: number, to: number) {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  function add(media: Media[]) {
    const existing = new Set(items.map((i) => i.media.id));
    const fresh = media.filter((m) => !existing.has(m.id)).map((m) => ({ media: m, caption: null }));
    onChange([...items, ...fresh].slice(0, max));
  }

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setPicking(true)}
          className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-canvas px-6 py-8 text-center transition-colors hover:border-brand-500 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink-muted">
            <Icon name="image" className="h-4 w-4" />
          </span>
          <span className="text-sm font-medium text-ink">Tambah foto galeri</span>
          <span className="text-xs text-ink-muted">Foto sebelum, proses, dan sesudah pekerjaan. Maksimal {max} foto.</span>
        </button>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {items.map((item, index) => (
              <li key={item.media.id} className="overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface">
                <div className="relative">
                  <MediaThumb media={item.media} className="aspect-[4/3] w-full" />
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-white tabular-nums">{index + 1}</span>
                </div>
                <div className="space-y-2 p-2">
                  <Input
                    aria-label={`Keterangan foto ${index + 1}`}
                    placeholder="Keterangan (opsional)"
                    maxLength={255}
                    value={item.caption ?? ""}
                    disabled={disabled}
                    onChange={(e) => onChange(items.map((it, i) => (i === index ? { ...it, caption: e.target.value } : it)))}
                    className="h-8 text-xs max-sm:h-9"
                  />
                  {!disabled && (
                    <div className="flex items-center justify-between">
                      <div className="flex">
                        <IconButton icon="arrowLeftSmall" label="Geser ke kiri" disabled={index === 0} onClick={() => move(index, index - 1)} />
                        <IconButton icon="chevronRight" label="Geser ke kanan" disabled={index === items.length - 1} onClick={() => move(index, index + 1)} />
                      </div>
                      <IconButton icon="trash" tone="danger" label="Keluarkan dari galeri" onClick={() => onChange(items.filter((_, i) => i !== index))} />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {!disabled && items.length < max && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setPicking(true)}>
              <Icon name="plus" />
              Tambah foto
            </Button>
          )}
        </>
      )}
      {error && <p className="text-xs text-danger-600">{error}</p>}
      <MediaPickerDialog open={picking} onClose={() => setPicking(false)} multiple onSelectMany={add} />
    </div>
  );
}
