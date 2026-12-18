"use client";

import { useEffect, useId, useRef, useState } from "react";
import { isoDate } from "@/lib/format";
import { cn } from "./cn";
import { Icon } from "./icon";

export type DateRangeValue = { from: string; to: string };

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const monthTitle = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const dayLong = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const short = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const shortYear = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

const parse = (iso: string) => new Date(`${iso}T00:00:00`);
const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const addMonths = (date: Date, n: number) => new Date(date.getFullYear(), date.getMonth() + n, 1);

/** "1 Des – 31 Des 2026", "28 Des 2026 – 5 Jan 2027", atau satu tanggal. */
export function formatRange({ from, to }: DateRangeValue): string {
  if (!from && !to) return "";
  if (!to || from === to) return shortYear.format(parse(from || to));
  if (!from) return `s.d. ${shortYear.format(parse(to))}`;
  const a = parse(from);
  const b = parse(to);
  return `${a.getFullYear() === b.getFullYear() ? short.format(a) : shortYear.format(a)} – ${shortYear.format(b)}`;
}

/** Sel tanggal satu bulan, dimulai Senin; null = sel kosong sebelum tanggal 1. */
function monthCells(month: Date): (string | null)[] {
  const lead = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoDate(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
}

/**
 * Pemilih rentang tanggal: tombol yang membuka kalender.
 * Klik tanggal awal lalu tanggal akhir, kemudian Terapkan. Kosong = semua tanggal.
 */
export function DateRangePicker({
  value,
  onChange,
  placeholder = "Semua tanggal",
  label = "Rentang tanggal",
}: {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  placeholder?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRangeValue>(value);
  const [hover, setHover] = useState<string | null>(null);
  const [alignRight, setAlignRight] = useState(false);
  const [view, setView] = useState(() => firstOfMonth(value.from ? parse(value.from) : new Date()));
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const today = isoDate(new Date());
  const hasValue = !!(value.from || value.to);

  function show() {
    setDraft(value);
    setHover(null);
    setView(firstOfMonth(value.from ? parse(value.from) : new Date()));
    // Rata kanan bila tombol terlalu dekat tepi kanan layar untuk dua bulan.
    const rect = root.current?.getBoundingClientRect();
    setAlignRight(!!rect && window.innerWidth >= 640 && window.innerWidth - rect.left < 600);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => !root.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(day: string) {
    // Klik pertama = awal; klik kedua = akhir (ditukar bila lebih awal); klik berikutnya mulai ulang.
    if (!draft.from || draft.to) return setDraft({ from: day, to: "" });
    setDraft(day < draft.from ? { from: day, to: draft.from } : { from: draft.from, to: day });
  }

  function apply() {
    onChange(draft.from && !draft.to ? { from: draft.from, to: draft.from } : draft);
    setOpen(false);
  }

  // Rentang yang disorot: hasil pilihan, atau pratinjau saat kursor di atas tanggal akhir.
  const end = draft.to || (draft.from && hover ? hover : "");
  const [lo, hi] = draft.from && end ? [draft.from < end ? draft.from : end, draft.from < end ? end : draft.from] : [draft.from, draft.from];

  const renderMonth = (month: Date, className?: string) => (
    <div className={className}>
      <p className="mb-2 text-center text-sm font-semibold text-ink capitalize">{monthTitle.format(month)}</p>
      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-ink-faint">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7" onPointerLeave={() => setHover(null)}>
        {monthCells(month).map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />;
          const edge = day === lo || day === hi;
          const inside = !!lo && !!hi && day > lo && day < hi;
          return (
            <button
              key={day}
              type="button"
              aria-label={dayLong.format(parse(day))}
              aria-pressed={edge}
              onClick={() => pick(day)}
              onPointerEnter={() => setHover(day)}
              className={cn(
                "relative h-9 cursor-pointer text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                inside && "bg-brand-50 text-ink",
                edge && "rounded-[var(--radius-control)] bg-brand-600 font-semibold text-on-accent",
                !edge && !inside && "rounded-[var(--radius-control)] text-ink hover:bg-panel",
                day === today && !edge && "font-semibold text-brand-600",
              )}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div ref={root} className="relative">
      <div
        className={cn(
          "flex h-9 items-center rounded-[var(--radius-control)] border border-line bg-surface text-sm transition-colors max-sm:h-11",
          open && "border-brand-500 ring-3 ring-brand-100",
        )}
      >
        <button
          type="button"
          aria-label={`${label}: ${hasValue ? formatRange(value) : placeholder}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? setOpen(false) : show())}
          className="flex h-full cursor-pointer items-center gap-2 pr-2 pl-3 whitespace-nowrap"
        >
          <Icon name="calendar" className="h-4 w-4 text-ink-muted" />
          <span className={hasValue ? "text-ink tabular-nums" : "text-ink-muted"}>{hasValue ? formatRange(value) : placeholder}</span>
          {!hasValue && <Icon name="chevronDown" className="h-4 w-4 text-ink-faint" />}
        </button>
        {hasValue && (
          <button
            type="button"
            aria-label="Hapus filter tanggal"
            onClick={() => onChange({ from: "", to: "" })}
            className="mr-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-ink-faint hover:bg-panel hover:text-ink"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className={cn(
            "absolute top-full z-30 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-line bg-surface p-3 shadow-[var(--shadow-overlay)] sm:w-auto",
            alignRight ? "right-0" : "left-0",
          )}
        >
          <div className="relative">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => setView((v) => addMonths(v, -1))}
              className="absolute top-0 left-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-ink-muted hover:bg-panel hover:text-ink"
            >
              <Icon name="chevronRight" className="h-4 w-4 rotate-180" />
            </button>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => setView((v) => addMonths(v, 1))}
              className="absolute top-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-ink-muted hover:bg-panel hover:text-ink"
            >
              <Icon name="chevronRight" className="h-4 w-4" />
            </button>
            <div className="flex gap-6">
              {renderMonth(view, "w-full sm:w-64")}
              {renderMonth(addMonths(view, 1), "hidden w-64 sm:block")}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <p className="text-xs text-ink-muted tabular-nums">
              {!draft.from ? "Pilih tanggal awal" : !draft.to ? `${shortYear.format(parse(draft.from))} – pilih tanggal akhir` : formatRange(draft)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-8 cursor-pointer rounded-[var(--radius-control)] px-3 text-sm font-medium text-ink-muted hover:bg-panel hover:text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!draft.from}
                onClick={apply}
                className="h-8 cursor-pointer rounded-[var(--radius-control)] bg-brand-600 px-3 text-sm font-medium text-on-accent hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-55"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
