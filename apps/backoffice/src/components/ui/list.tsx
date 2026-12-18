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
export function SegmentedFilter<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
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

type PageMeta = { current_page: number; last_page: number; per_page: number; total: number };

/** Nomor urut baris (index + 1) yang berlanjut antar halaman. */
export function rowNumber(meta: PageMeta | undefined, index: number) {
  return meta ? (meta.current_page - 1) * meta.per_page + index + 1 : index + 1;
}

/** Halaman yang ditampilkan: pertama, terakhir, dan sekitar halaman aktif. */
function pageItems(current: number, last: number): (number | "gap")[] {
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  const items: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push(p - sorted[i - 1] === 2 ? p - 1 : "gap");
    items.push(p);
  });
  return items;
}

/** Ringkasan dan navigasi halaman; tampil di setiap tabel daftar (20 baris per halaman). */
export function Pagination({ meta, noun, onPage }: { meta: PageMeta; noun: string; onPage: (page: number) => void }) {
  if (meta.total === 0) return null;
  const from = (meta.current_page - 1) * meta.per_page + 1;
  const to = Math.min(meta.current_page * meta.per_page, meta.total);
  const pageButton = "h-8 min-w-8 cursor-pointer rounded-[var(--radius-control)] px-2 text-sm tabular-nums transition-colors max-sm:h-10 max-sm:min-w-10";

  return (
    <nav aria-label={`Halaman ${noun}`} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-muted">
      <span className="tabular-nums">
        Menampilkan {from}–{to} dari {meta.total} {noun}
      </span>
      {meta.last_page > 1 && (
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            className="px-2!"
            aria-label="Halaman sebelumnya"
            disabled={meta.current_page <= 1}
            onClick={() => onPage(meta.current_page - 1)}
          >
            <Icon name="arrowLeftSmall" />
          </Button>
          <span className="px-2 tabular-nums sm:hidden">
            {meta.current_page} / {meta.last_page}
          </span>
          <div className="hidden items-center gap-1 sm:flex">
            {pageItems(meta.current_page, meta.last_page).map((item, i) =>
              item === "gap" ? (
                <span key={`gap-${i}`} className="px-1 text-ink-faint">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  aria-current={item === meta.current_page ? "page" : undefined}
                  aria-label={`Halaman ${item}`}
                  onClick={() => onPage(item)}
                  className={cn(
                    pageButton,
                    item === meta.current_page ? "bg-brand-50 font-medium text-brand-700" : "text-ink-muted hover:bg-panel hover:text-ink",
                  )}
                >
                  {item}
                </button>
              ),
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="px-2!"
            aria-label="Halaman berikutnya"
            disabled={meta.current_page >= meta.last_page}
            onClick={() => onPage(meta.current_page + 1)}
          >
            <Icon name="chevronRight" />
          </Button>
        </div>
      )}
    </nav>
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
