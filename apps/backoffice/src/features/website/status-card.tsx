"use client";

import { cn } from "@/components/ui/cn";
import { Card, CardHeader } from "@/components/ui/feedback";

export type StatusOption<T extends string> = { value: T; label: string; hint: string };

/** Pilihan status konten (Tayang/Draf/Terjadwal) sebagai kartu radio yang mudah dipahami. */
export function StatusCard<T extends string>({
  name,
  value,
  options,
  onChange,
  error,
  children,
}: {
  name: string;
  value: T;
  options: StatusOption<T>[];
  onChange: (value: T) => void;
  error?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader title="Status" />
      <div className="space-y-2 p-5" role="radiogroup" aria-label="Status">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border px-3 py-2.5 transition-colors",
              value === option.value ? "border-brand-500 bg-brand-50" : "border-line hover:bg-panel",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="mt-0.5 accent-[var(--color-brand-500)]"
            />
            <span>
              <span className="block text-sm font-medium text-ink">{option.label}</span>
              <span className="block text-xs text-ink-muted">{option.hint}</span>
            </span>
          </label>
        ))}
        {children}
        {error && <p className="text-xs text-danger-600">{error}</p>}
      </div>
    </Card>
  );
}

export const PUBLISH_OPTIONS: StatusOption<"published" | "draft">[] = [
  { value: "published", label: "Tayang", hint: "Tampil di website." },
  { value: "draft", label: "Draf", hint: "Disimpan, belum tampil di website." },
];
