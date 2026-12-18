"use client";

import { useId, useState } from "react";
import { cn } from "@/components/ui/cn";
import { Icon } from "@/components/ui/icon";
import { useArticleTags } from "./api";

/** Isian tag: ketik lalu Enter atau koma; saran diambil dari tag yang sudah pernah dipakai. */
export function TagInput({ value, onChange, max = 10, disabled }: { value: string[]; onChange: (tags: string[]) => void; max?: number; disabled?: boolean }) {
  const id = useId();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const known = useArticleTags();

  const lower = value.map((t) => t.toLowerCase());
  const q = text.trim().toLowerCase();
  const suggestions = (known.data ?? []).filter((t) => !lower.includes(t.name.toLowerCase()) && (!q || t.name.toLowerCase().includes(q))).slice(0, 6);

  function add(raw: string) {
    const tag = raw.trim().replace(/\s+/g, " ");
    if (tag.length < 2 || lower.includes(tag.toLowerCase()) || value.length >= max) return;
    onChange([...value, tag]);
    setText("");
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        Tag
      </label>
      <div
        className={cn(
          "flex min-h-9 flex-wrap items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface px-2 py-1.5 transition-colors max-sm:min-h-11",
          focused && "border-brand-500 ring-3 ring-brand-100",
        )}
      >
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-panel py-0.5 pr-1 pl-2.5 text-xs font-medium text-ink">
            {tag}
            {!disabled && (
              <button
                type="button"
                aria-label={`Hapus tag ${tag}`}
                onClick={() => onChange(value.filter((t) => t !== tag))}
                className="grid h-4 w-4 cursor-pointer place-items-center rounded-full text-ink-muted hover:bg-line hover:text-ink"
              >
                <Icon name="close" className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}
        <input
          id={id}
          value={text}
          disabled={disabled || value.length >= max}
          onChange={(e) => {
            const next = e.target.value;
            if (next.endsWith(",")) add(next.slice(0, -1));
            else setText(next);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && !text && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            if (text.trim()) add(text);
          }}
          placeholder={value.length >= max ? `Maksimal ${max} tag` : value.length ? "" : "Contoh: sumur bor, tips"}
          className="min-w-24 flex-1 bg-transparent px-1 text-sm text-ink outline-none placeholder:text-ink-faint"
        />
      </div>
      <p className="mt-1.5 text-xs text-ink-muted">Tekan Enter atau koma setelah mengetik tag.</p>
      {focused && suggestions.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-20 mt-1 rounded-[var(--radius-control)] border border-line bg-surface p-1 shadow-[var(--shadow-overlay)]">
          {suggestions.map((t) => (
            <li key={t.name}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  add(t.name);
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm text-ink hover:bg-panel"
              >
                {t.name}
                <span className="text-xs text-ink-faint tabular-nums">{t.count} artikel</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
