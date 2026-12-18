"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import type { ApiError } from "@/lib/api";
import type { Media, SeoMetadata } from "@/lib/types";
import { MediaField } from "./media";

export const TITLE_LIMIT = 60;
export const DESCRIPTION_LIMIT = 160;

export const ROBOTS_OPTIONS = [
  { value: "index,follow", label: "Tampil di Google (disarankan)" },
  { value: "noindex,follow", label: "Sembunyikan dari Google" },
  { value: "index,nofollow", label: "Tampil, tapi jangan ikuti tautan" },
  { value: "noindex,nofollow", label: "Sembunyikan dan jangan ikuti tautan" },
];

export const SCHEMA_TYPES = ["Organization", "LocalBusiness", "Service", "Article", "CreativeWork", "WebPage"];

/** State form SEO: field teks + objek media untuk pratinjau gambar. */
export type SeoForm = {
  meta_title: string;
  meta_description: string;
  focus_keyword: string;
  canonical_url: string;
  robots: string;
  og_title: string;
  og_description: string;
  og_image: Media | null;
  twitter_card: string;
  twitter_title: string;
  twitter_description: string;
  twitter_image: Media | null;
  schema_type: string;
};

export function seoFormFrom(seo: SeoMetadata | null | undefined): SeoForm {
  return {
    meta_title: seo?.meta_title ?? "",
    meta_description: seo?.meta_description ?? "",
    focus_keyword: seo?.focus_keyword ?? "",
    canonical_url: seo?.canonical_url ?? "",
    robots: seo?.robots ?? "",
    og_title: seo?.og_title ?? "",
    og_description: seo?.og_description ?? "",
    og_image: seo?.og_image ?? null,
    twitter_card: seo?.twitter_card ?? "",
    twitter_title: seo?.twitter_title ?? "",
    twitter_description: seo?.twitter_description ?? "",
    twitter_image: seo?.twitter_image ?? null,
    schema_type: seo?.schema_type ?? "",
  };
}

/** Payload API: media menjadi id, string kosong menjadi null. */
export function seoPayload(form: SeoForm) {
  const { og_image, twitter_image, ...text } = form;
  const clean = Object.fromEntries(Object.entries(text).map(([key, value]) => [key, value.trim() === "" ? null : value.trim()]));
  return { ...clean, og_media_id: og_image?.id ?? null, twitter_media_id: twitter_image?.id ?? null };
}

function Counter({ value, limit }: { value: string; limit: number }) {
  const over = value.length > limit;
  return (
    <span className={cn("text-xs tabular-nums", over ? "text-warning-600" : "text-ink-faint")}>
      {value.length}/{limit}
    </span>
  );
}

/** Pratinjau hasil pencarian Google: membantu orang awam memahami fungsi judul dan deskripsi. */
export function GooglePreview({ title, description, url }: { title: string; description: string; url: string }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-surface p-4" aria-label="Pratinjau di Google">
      <p className="mb-2 text-xs font-medium tracking-wide text-ink-faint uppercase">Pratinjau di Google</p>
      <p className="truncate text-xs text-ink-muted">{url}</p>
      <p className="mt-0.5 line-clamp-1 text-lg leading-snug text-[#1a0dab]">{title || "Judul halaman"}</p>
      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-muted">{description || "Deskripsi singkat halaman akan tampil di sini."}</p>
    </div>
  );
}

type Props = {
  value: SeoForm;
  onChange: (value: SeoForm) => void;
  /** Nilai yang dipakai jika judul/deskripsi SEO dikosongkan. */
  fallbackTitle: string;
  fallbackDescription: string;
  previewUrl: string;
  error?: ApiError | null;
  /** Awalan nama field pada error validasi API, misalnya "seo.". */
  errorPrefix?: string;
  disabled?: boolean;
};

/**
 * Field SEO yang dipakai bersama (layanan, halaman statis, nanti portofolio dan artikel).
 * Bagian dasar selalu terlihat; pengaturan media sosial dan teknis dilipat.
 */
export function SeoFields({ value, onChange, fallbackTitle, fallbackDescription, previewUrl, error, errorPrefix = "", disabled }: Props) {
  const [advanced, setAdvanced] = useState(false);
  const set = <K extends keyof SeoForm>(key: K, v: SeoForm[K]) => onChange({ ...value, [key]: v });
  const err = (field: string) => error?.field(`${errorPrefix}${field}`);

  return (
    <div className="space-y-4">
      <GooglePreview title={value.meta_title || fallbackTitle} description={value.meta_description || fallbackDescription} url={previewUrl} />

      <div className="space-y-1.5">
        <Field label="Judul di Google" error={err("meta_title")} hint={`Kosongkan untuk memakai "${fallbackTitle || "judul otomatis"}".`}>
          {(props) => (
            <Input {...props} value={value.meta_title} onChange={(e) => set("meta_title", e.target.value)} placeholder={fallbackTitle} maxLength={255} disabled={disabled} />
          )}
        </Field>
        <div className="flex justify-end">
          <Counter value={value.meta_title || fallbackTitle} limit={TITLE_LIMIT} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Field label="Deskripsi di Google" error={err("meta_description")} hint="Satu sampai dua kalimat yang membuat orang ingin mengklik.">
          {(props) => (
            <Textarea
              {...props}
              rows={3}
              value={value.meta_description}
              onChange={(e) => set("meta_description", e.target.value)}
              placeholder={fallbackDescription}
              maxLength={500}
              disabled={disabled}
            />
          )}
        </Field>
        <div className="flex justify-end">
          <Counter value={value.meta_description || fallbackDescription} limit={DESCRIPTION_LIMIT} />
        </div>
      </div>

      <Field label="Kata kunci utama" error={err("focus_keyword")} hint="Kata yang biasa diketik calon pelanggan di Google, misalnya: jasa bor sumur bogor.">
        {(props) => <Input {...props} value={value.focus_keyword} onChange={(e) => set("focus_keyword", e.target.value)} maxLength={100} disabled={disabled} />}
      </Field>

      <button
        type="button"
        onClick={() => setAdvanced((v) => !v)}
        aria-expanded={advanced}
        className="flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] border border-line px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-panel"
      >
        Pengaturan lanjutan: media sosial dan teknis
        <Icon name="chevronDown" className={cn("h-4 w-4 text-ink-muted transition-transform", advanced && "rotate-180")} />
      </button>

      {advanced && (
        <div className="space-y-5 rounded-[var(--radius-control)] border border-line bg-canvas p-4">
          <fieldset className="space-y-4">
            <legend className="mb-1 text-sm font-semibold text-ink">Saat dibagikan ke WhatsApp, Facebook, dan lainnya</legend>
            <Field label="Judul" error={err("og_title")} hint="Kosongkan untuk memakai judul di Google.">
              {(props) => <Input {...props} value={value.og_title} onChange={(e) => set("og_title", e.target.value)} maxLength={255} disabled={disabled} />}
            </Field>
            <Field label="Deskripsi" error={err("og_description")}>
              {(props) => <Textarea {...props} rows={2} value={value.og_description} onChange={(e) => set("og_description", e.target.value)} maxLength={500} disabled={disabled} />}
            </Field>
            <MediaField
              label="Gambar"
              hint="Ukuran ideal 1200 × 630 piksel. Kosongkan untuk memakai gambar utama."
              media={value.og_image}
              onChange={(m) => set("og_image", m)}
              error={err("og_media_id")}
              disabled={disabled}
            />
          </fieldset>

          <fieldset className="space-y-4 border-t border-line pt-4">
            <legend className="sr-only">X / Twitter</legend>
            <p className="text-sm font-semibold text-ink">X / Twitter</p>
            <Field label="Bentuk kartu" error={err("twitter_card")}>
              {(props) => (
                <Select {...props} value={value.twitter_card} onChange={(e) => set("twitter_card", e.target.value)} disabled={disabled}>
                  <option value="">Ikuti pengaturan umum</option>
                  <option value="summary_large_image">Gambar besar</option>
                  <option value="summary">Ringkas</option>
                </Select>
              )}
            </Field>
            <Field label="Judul" error={err("twitter_title")}>
              {(props) => <Input {...props} value={value.twitter_title} onChange={(e) => set("twitter_title", e.target.value)} maxLength={255} disabled={disabled} />}
            </Field>
            <Field label="Deskripsi" error={err("twitter_description")}>
              {(props) => <Textarea {...props} rows={2} value={value.twitter_description} onChange={(e) => set("twitter_description", e.target.value)} maxLength={500} disabled={disabled} />}
            </Field>
            <MediaField label="Gambar" media={value.twitter_image} onChange={(m) => set("twitter_image", m)} error={err("twitter_media_id")} disabled={disabled} />
          </fieldset>

          <fieldset className="space-y-4 border-t border-line pt-4">
            <legend className="sr-only">Teknis</legend>
            <p className="text-sm font-semibold text-ink">Teknis</p>
            <Field label="Tampil di mesin pencari" error={err("robots")}>
              {(props) => (
                <Select {...props} value={value.robots} onChange={(e) => set("robots", e.target.value)} disabled={disabled}>
                  <option value="">Ikuti pengaturan umum</option>
                  {ROBOTS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="URL kanonik" error={err("canonical_url")} hint="Isi hanya jika halaman ini salinan dari halaman lain.">
              {(props) => (
                <Input {...props} type="url" value={value.canonical_url} onChange={(e) => set("canonical_url", e.target.value)} placeholder="https://" disabled={disabled} />
              )}
            </Field>
            <Field label="Jenis data terstruktur" error={err("schema_type")} hint="Membantu Google memahami isi halaman.">
              {(props) => (
                <Select {...props} value={value.schema_type} onChange={(e) => set("schema_type", e.target.value)} disabled={disabled}>
                  <option value="">Otomatis</option>
                  {SCHEMA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </fieldset>
        </div>
      )}
    </div>
  );
}
