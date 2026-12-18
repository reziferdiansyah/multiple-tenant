"use client";

import { useState } from "react";
import { cn } from "./cn";
import { Icon } from "./icon";

/*
 * Kerangka form buat/ubah yang seragam:
 * - satu kolom isian (kiri), info pendukung opsional di kanan (hanya saat mengubah data),
 * - isian penting tampil, sisanya di balik "Detail lain",
 * - tombol simpan selalu di bawah form dan tetap terlihat saat menggulir.
 */

export function FormLayout({
  aside,
  wide = false,
  children,
}: {
  aside?: React.ReactNode;
  /** Untuk form bertabel (item penawaran/invoice). */ wide?: boolean;
  children: React.ReactNode;
}) {
  if (!aside) return <div className={cn("space-y-5", wide ? "max-w-5xl" : "max-w-3xl")}>{children}</div>;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-5">{children}</div>
      <aside className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">{aside}</aside>
    </div>
  );
}

/** Kelompok isian dengan judul singkat. */
export function FormSection({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]", className)}>
      {title && <h2 className="px-5 pt-4 text-sm font-semibold text-ink">{title}</h2>}
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

/** Dua isian berdampingan di layar lebar, bertumpuk di HP. */
export function FieldRow({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={cn("grid gap-4", cols === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")}>{children}</div>;
}

/**
 * Isian tambahan yang jarang dipakai, tersembunyi sampai dibuka.
 * Terbuka sendiri bila sudah ada isinya atau ada error di dalamnya, supaya tidak ada data yang "hilang".
 */
export function MoreFields({
  label = "Detail lain",
  summary,
  open: forceOpen = false,
  bare = false,
  children,
}: {
  label?: string;
  summary?: string;
  open?: boolean;
  /** Tanpa garis pemisah di atas (bila berdiri sendiri dalam kartu). */
  bare?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const shown = open || forceOpen;
  return (
    <div className={cn(!bare && "border-t border-line pt-4")}>
      {!forceOpen && (
        <button
          type="button"
          aria-expanded={shown}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center gap-2 text-left text-sm font-medium text-ink-muted hover:text-ink"
        >
          <Icon name="chevronRight" className={cn("h-4 w-4 shrink-0 transition-transform", shown && "rotate-90")} />
          <span className="shrink-0">{label}</span>
          {summary && !shown && <span className="min-w-0 truncate font-normal text-ink-faint">· {summary}</span>}
        </button>
      )}
      {shown && <div className={cn("space-y-4", !forceOpen && "mt-4")}>{children}</div>}
    </div>
  );
}

/** Baris tombol di bawah form, menempel di bawah layar saat form panjang. */
export function FormActions({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-[var(--radius-card)] lg:border lg:bg-surface/95 lg:px-5">
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {note && <p className="hidden text-xs text-ink-muted sm:ml-auto sm:block sm:text-right">{note}</p>}
      </div>
    </div>
  );
}
