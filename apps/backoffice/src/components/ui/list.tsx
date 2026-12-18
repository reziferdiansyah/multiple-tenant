"use client";

import { Button } from "./button";
import { cn } from "./cn";
import { Input } from "./form";
import { Icon } from "./icon";

/** Kotak pencarian daftar dengan ikon. */
export function SearchInput({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="relative block w-full sm:max-w-sm">
      <span className="sr-only">{label}</span>
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      <Input type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="pl-9" />
    </label>
  );
}

/** Filter pilihan tunggal berbentuk tombol bersambung; bisa digeser di HP. */
export function SegmentedFilter<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
      <div role="group" aria-label={label} className="inline-flex min-w-max rounded-[var(--radius-control)] border border-line bg-canvas p-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-8 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 text-sm whitespace-nowrap transition-colors max-sm:h-9",
              value === option.value ? "bg-surface font-medium text-ink shadow-[var(--shadow-raised)]" : "text-ink-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Pagination({ meta, noun, onPage }: { meta: { current_page: number; last_page: number; total: number }; noun: string; onPage: (page: number) => void }) {
  if (meta.last_page <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-muted">
      <span className="tabular-nums">
        Halaman {meta.current_page} dari {meta.last_page} · {meta.total} {noun}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={meta.current_page <= 1} onClick={() => onPage(meta.current_page - 1)}>
          Sebelumnya
        </Button>
        <Button variant="secondary" size="sm" disabled={meta.current_page >= meta.last_page} onClick={() => onPage(meta.current_page + 1)}>
          Berikutnya
        </Button>
      </div>
    </div>
  );
}

/** Wadah daftar: toolbar di atas, isi di bawah. */
export function ListPanel({ toolbar, children }: { toolbar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
      <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">{toolbar}</div>
      {children}
    </div>
  );
}
