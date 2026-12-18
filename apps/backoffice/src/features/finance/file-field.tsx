"use client";

import { useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { PrivateFile } from "@/lib/types";

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
const MAX_BYTES = 10 * 1024 * 1024;

function size(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Lampiran privat (bukti bayar, nota): foto atau PDF, maksimal 10 MB.
 * `current` adalah file yang sudah tersimpan; `file` adalah pilihan baru yang belum diunggah.
 */
export function FileField({
  label,
  hint,
  error,
  file,
  current,
  onChange,
  onRemoveCurrent,
  disabled,
}: {
  label: string;
  hint?: string;
  error?: string;
  file: File | null;
  current?: PrivateFile | null;
  onChange: (file: File | null) => void;
  onRemoveCurrent?: () => void;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const tooBig = file !== null && file.size > MAX_BYTES;
  const message = tooBig ? "Ukuran file maksimal 10 MB." : error;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        ref={input}
        id={id}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      {file || current ? (
        <div className="flex items-center gap-3 rounded-[var(--radius-control)] border border-line bg-canvas px-3 py-2">
          <Icon name={(file?.type ?? current?.mime_type ?? "").startsWith("image/") ? "image" : "file"} className="h-4 w-4 shrink-0 text-ink-muted" />
          <div className="min-w-0 flex-1 text-sm">
            {file ? (
              <p className="truncate text-ink">{file.name}</p>
            ) : (
              <a href={current!.url} target="_blank" rel="noopener noreferrer" className="block truncate text-ink hover:underline">
                {current!.file_name}
              </a>
            )}
            <p className="text-xs text-ink-muted">{file ? `${size(file.size)} · belum diunggah` : size(current!.file_size)}</p>
          </div>
          {!disabled && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (file) onChange(null);
                else onRemoveCurrent?.();
              }}
            >
              Hapus
            </Button>
          )}
        </div>
      ) : (
        <Button variant="secondary" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
          <Icon name="paperclip" />
          Pilih foto atau PDF
        </Button>
      )}
      {message ? <p className="text-xs text-danger-600">{message}</p> : hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export const fileTooBig = (file: File | null) => file !== null && file.size > MAX_BYTES;
