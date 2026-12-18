"use client";

import { Input, Select } from "@/components/ui/form";
import { isoDate } from "@/lib/format";
import type { DateRange } from "./api";

type Preset = "this-month" | "last-month" | "3-months" | "this-year" | "all" | "custom";

function presetRange(preset: Preset): DateRange {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (preset) {
    case "this-month":
      return { from: isoDate(new Date(y, m, 1)), to: isoDate(new Date(y, m + 1, 0)) };
    case "last-month":
      return { from: isoDate(new Date(y, m - 1, 1)), to: isoDate(new Date(y, m, 0)) };
    case "3-months":
      return { from: isoDate(new Date(y, m - 2, 1)), to: isoDate(new Date(y, m + 1, 0)) };
    case "this-year":
      return { from: isoDate(new Date(y, 0, 1)), to: isoDate(new Date(y, 11, 31)) };
    default:
      return { from: "", to: "" };
  }
}

const PRESETS: { value: Preset; label: string }[] = [
  { value: "this-month", label: "Bulan ini" },
  { value: "last-month", label: "Bulan lalu" },
  { value: "3-months", label: "3 bulan terakhir" },
  { value: "this-year", label: "Tahun ini" },
  { value: "all", label: "Semua tanggal" },
  { value: "custom", label: "Pilih tanggal…" },
];

function presetOf(range: DateRange): Preset {
  return (
    PRESETS.find((p) => p.value !== "custom" && p.value !== "all" && JSON.stringify(presetRange(p.value)) === JSON.stringify(range))?.value ??
    (range.from || range.to ? "custom" : "all")
  );
}

/** Filter rentang tanggal: pilihan cepat, atau tanggal sendiri. */
export function DateRangeFilter({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  const preset = presetOf(value);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Rentang tanggal"
        className="w-auto! min-w-40"
        value={preset}
        onChange={(e) => {
          const next = e.target.value as Preset;
          onChange(next === "custom" ? (value.from || value.to ? value : presetRange("this-month")) : presetRange(next));
        }}
      >
        {PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </Select>
      {preset === "custom" && (
        <span className="flex items-center gap-1.5">
          <Input
            aria-label="Dari tanggal"
            type="date"
            className="w-auto!"
            value={value.from}
            max={value.to || undefined}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
          />
          <span className="text-sm text-ink-muted">s.d.</span>
          <Input
            aria-label="Sampai tanggal"
            type="date"
            className="w-auto!"
            value={value.to}
            min={value.from || undefined}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
          />
        </span>
      )}
    </div>
  );
}
