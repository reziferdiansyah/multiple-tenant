"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { useSeoPage, useSeoPages, useSeoSettings, useSitemap } from "@/features/website/api";
import { MediaField } from "@/features/website/media";
import { DESCRIPTION_LIMIT, GooglePreview, ROBOTS_OPTIONS, type SeoForm, SeoFields, seoFormFrom, seoPayload } from "@/features/website/seo-fields";
import { ApiError } from "@/lib/api";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Media, SeoPage, SeoSettings, SitemapEntry } from "@/lib/types";

const tabs = [
  { key: "general", label: "Pengaturan umum" },
  { key: "pages", label: "Per halaman" },
  { key: "sitemap", label: "Sitemap" },
] as const;

export default function SeoPage() {
  return (
    <RequirePermission permission="seo.view">
      <Seo />
    </RequirePermission>
  );
}

function Seo() {
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("general");

  return (
    <>
      <PageHeader title="SEO" />

      <div role="tablist" aria-label="Bagian SEO" className="mb-5 flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "-mb-px cursor-pointer border-b-2 px-3 py-2.5 text-sm transition-colors max-sm:flex-1",
              tab === t.key ? "border-brand-600 font-medium text-brand-600" : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "general" ? <GeneralLoader /> : tab === "pages" ? <PagesList /> : <Sitemap />}
    </>
  );
}

function GeneralLoader() {
  const settings = useSeoSettings();
  if (settings.isPending) return <Skeleton className="h-96 w-full" />;
  if (settings.isError) return <Alert tone="danger">{errorMessage(settings.error)}</Alert>;
  return <GeneralForm key={JSON.stringify(settings.data)} settings={settings.data} />;
}

type GeneralFormState = {
  site_name: string;
  default_title: string;
  title_separator: string;
  default_description: string;
  default_og_image: Media | null;
  default_robots: string;
  canonical_base_url: string;
  twitter_card: string;
  twitter_site: string;
  organization_name: string;
  organization_logo: Media | null;
};

function GeneralForm({ settings }: { settings: SeoSettings }) {
  const toast = useToast();
  const { can, context } = useSession();
  const readOnly = !can("seo.update");
  const [form, setForm] = useState<GeneralFormState>({
    site_name: settings.site_name ?? "",
    default_title: settings.default_title ?? "",
    title_separator: settings.title_separator ?? "|",
    default_description: settings.default_description ?? "",
    default_og_image: settings.default_og_image,
    default_robots: settings.default_robots,
    canonical_base_url: settings.canonical_base_url ?? "",
    twitter_card: settings.twitter_card,
    twitter_site: settings.twitter_site ?? "",
    organization_name: settings.organization_name ?? "",
    organization_logo: settings.organization_logo,
  });
  const set = <K extends keyof GeneralFormState>(key: K, value: GeneralFormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

  const save = useTenantMutation((api, f: GeneralFormState) =>
    api.fetch("/backoffice/seo/settings", {
      method: "PUT",
      body: {
        site_name: orNull(f.site_name),
        default_title: orNull(f.default_title),
        title_separator: f.title_separator.trim() || "|",
        default_description: orNull(f.default_description),
        default_og_media_id: f.default_og_image?.id ?? null,
        default_robots: f.default_robots,
        canonical_base_url: orNull(f.canonical_base_url),
        twitter_card: f.twitter_card,
        twitter_site: orNull(f.twitter_site),
        organization_name: orNull(f.organization_name),
        organization_logo_media_id: f.organization_logo?.id ?? null,
        social_profiles: settings.social_profiles,
      },
    }),
  );
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  const siteName = form.site_name || context?.tenant.name || "";
  const domain = form.canonical_base_url.replace(/^https?:\/\//, "").replace(/\/$/, "") || "namausaha.com";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(form, {
          onSuccess: () => toast.success("Pengaturan SEO disimpan"),
          onError: (e) => toast.error("Pengaturan belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
        });
      }}
    >
      <fieldset disabled={readOnly} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Identitas website" description="Dipakai di semua halaman yang belum punya pengaturan sendiri." />
            <div className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
                <Field label="Nama website" error={err("site_name")} hint="Ditambahkan di belakang judul setiap halaman.">
                  {(props) => <Input {...props} maxLength={150} placeholder={context?.tenant.name} value={form.site_name} onChange={(e) => set("site_name", e.target.value)} />}
                </Field>
                <Field label="Pemisah" error={err("title_separator")}>
                  {(props) => (
                    <Select {...props} value={form.title_separator} onChange={(e) => set("title_separator", e.target.value)}>
                      {["|", "-", "–", "·", "•"].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
              <Field label="Judul beranda" error={err("default_title")} hint="Judul yang tampil di Google untuk halaman utama.">
                {(props) => (
                  <Input
                    {...props}
                    maxLength={255}
                    placeholder={`${siteName || "Nama usaha"} ${form.title_separator} Jasa ...`}
                    value={form.default_title}
                    onChange={(e) => set("default_title", e.target.value)}
                  />
                )}
              </Field>
              <Field
                label="Deskripsi utama"
                error={err("default_description")}
                hint={`${form.default_description.length}/${DESCRIPTION_LIMIT} karakter. Jelaskan usaha dan wilayah layanan Anda.`}
              >
                {(props) => <Textarea {...props} rows={3} maxLength={500} value={form.default_description} onChange={(e) => set("default_description", e.target.value)} />}
              </Field>
              <Field label="Alamat website" error={err("canonical_base_url")} hint="Dipakai untuk membentuk link resmi setiap halaman.">
                {(props) => <Input {...props} type="url" placeholder="https://emodbor.com" value={form.canonical_base_url} onChange={(e) => set("canonical_base_url", e.target.value)} />}
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Saat link dibagikan" description="WhatsApp, Facebook, X, dan aplikasi lain menampilkan gambar dan judul ini." />
            <div className="space-y-4 p-5">
              <MediaField
                label="Gambar bawaan"
                hint="Ukuran ideal 1200 × 630 piksel. Dipakai jika halaman tidak punya gambar sendiri."
                media={form.default_og_image}
                onChange={(m) => set("default_og_image", m)}
                error={err("default_og_media_id")}
                disabled={readOnly}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Bentuk kartu X / Twitter" error={err("twitter_card")}>
                  {(props) => (
                    <Select {...props} value={form.twitter_card} onChange={(e) => set("twitter_card", e.target.value)}>
                      <option value="summary_large_image">Gambar besar</option>
                      <option value="summary">Ringkas</option>
                    </Select>
                  )}
                </Field>
                <Field label="Akun X / Twitter" error={err("twitter_site")}>
                  {(props) => <Input {...props} placeholder="@namausaha" value={form.twitter_site} onChange={(e) => set("twitter_site", e.target.value)} />}
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Data usaha untuk Google" description="Membantu Google menampilkan nama dan logo usaha Anda." />
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <Field label="Nama resmi usaha" error={err("organization_name")}>
                {(props) => <Input {...props} maxLength={150} placeholder={context?.tenant.name} value={form.organization_name} onChange={(e) => set("organization_name", e.target.value)} />}
              </Field>
              <MediaField
                label="Logo untuk Google"
                aspect="square"
                media={form.organization_logo}
                onChange={(m) => set("organization_logo", m)}
                error={err("organization_logo_media_id")}
                disabled={readOnly}
              />
            </div>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
          <GooglePreview
            title={form.default_title || siteName}
            description={form.default_description}
            url={domain}
          />
          <Card>
            <CardHeader title="Tampil di mesin pencari" />
            <div className="p-5">
              <Field label="Pengaturan bawaan" error={err("default_robots")} hint="Pilih Sembunyikan hanya saat website belum siap dibuka publik.">
                {(props) => (
                  <Select {...props} value={form.default_robots} onChange={(e) => set("default_robots", e.target.value)}>
                    {ROBOTS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
          </Card>
          {!readOnly && (
            <Button type="submit" loading={save.isPending} className="w-full">
              Simpan pengaturan
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

function PagesList() {
  const pages = useSeoPages();
  const { can } = useSession();
  const [editing, setEditing] = useState<SeoPage | null>(null);

  return (
    <Card>
      <CardHeader title="Halaman website" description="Halaman tanpa pengaturan khusus memakai pengaturan umum. Layanan diatur langsung di menu Layanan." />
      {pages.isPending ? (
        <TableSkeleton cols={3} />
      ) : pages.isError ? (
        <div className="p-4">
          <Alert tone="danger">{errorMessage(pages.error)}</Alert>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {pages.data.map((page) => (
            <li key={page.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-ink">{page.name}</p>
                  {page.is_customized ? <Badge tone="brand">Diatur khusus</Badge> : <Badge>Otomatis</Badge>}
                </div>
                <p className="truncate text-xs text-ink-muted">
                  {page.path}
                  {page.meta_title && <> · {page.meta_title}</>}
                </p>
              </div>
              <IconButton icon="edit" label={can("seo.update") ? `Atur SEO ${page.name}` : `Lihat SEO ${page.name}`} onClick={() => setEditing(page)} />
            </li>
          ))}
        </ul>
      )}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing ? `SEO halaman ${editing.name}` : ""} description={editing?.path} size="lg">
        {editing && <PageSeoForm key={editing.key} page={editing} onClose={() => setEditing(null)} />}
      </Dialog>
    </Card>
  );
}

function PageSeoForm({ page, onClose }: { page: SeoPage; onClose: () => void }) {
  const detail = useSeoPage(page.key);
  const settings = useSeoSettings();

  if (detail.isPending || settings.isPending) return <Skeleton className="h-72 w-full" />;
  if (detail.isError) return <Alert tone="danger">{errorMessage(detail.error)}</Alert>;

  return <PageSeoEditor page={page} initial={seoFormFrom(detail.data.seo)} settings={settings.data ?? null} onClose={onClose} />;
}

function PageSeoEditor({ page, initial, settings, onClose }: { page: SeoPage; initial: SeoForm; settings: SeoSettings | null; onClose: () => void }) {
  const toast = useToast();
  const { can, context } = useSession();
  const readOnly = !can("seo.update");
  const [form, setForm] = useState(initial);
  const save = useTenantMutation((api, f: SeoForm) => api.fetch(`/backoffice/seo/pages/${page.key}`, { method: "PUT", body: seoPayload(f) }));
  const error = save.error instanceof ApiError ? save.error : null;

  const siteName = settings?.site_name || context?.tenant.name || "";
  const separator = settings?.title_separator || "|";
  const fallbackTitle = page.key === "home" ? settings?.default_title || siteName : `${page.name}${siteName ? ` ${separator} ${siteName}` : ""}`;
  const domain = settings?.canonical_base_url?.replace(/^https?:\/\//, "").replace(/\/$/, "") || "namausaha.com";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(form, {
          onSuccess: () => {
            toast.success(`SEO halaman ${page.name} disimpan`);
            onClose();
          },
          onError: (e) => toast.error("SEO belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
        });
      }}
      className="space-y-5"
    >
      <SeoFields
        value={form}
        onChange={setForm}
        fallbackTitle={fallbackTitle}
        fallbackDescription={settings?.default_description ?? ""}
        previewUrl={`${domain}${page.path === "/" ? "" : ` › ${page.path.slice(1)}`}`}
        error={error}
        disabled={readOnly}
      />
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>
          {readOnly ? "Tutup" : "Batal"}
        </Button>
        {!readOnly && (
          <Button type="submit" loading={save.isPending}>
            Simpan
          </Button>
        )}
      </div>
    </form>
  );
}

const SITEMAP_TYPES: Record<SitemapEntry["type"], string> = {
  page: "Halaman",
  service: "Layanan",
  portfolio: "Portofolio",
  article: "Artikel",
};

/** Daftar alamat yang dikirim ke Google; diperbarui otomatis setiap konten tayang atau disembunyikan. */
function Sitemap() {
  const sitemap = useSitemap();
  const settings = useSeoSettings();
  const base = settings.data?.canonical_base_url?.replace(/\/$/, "");

  return (
    <Card>
      <CardHeader
        title="Halaman yang dikirim ke Google"
        description="Diperbarui otomatis. Konten Draf, Terjadwal, dan halaman yang disembunyikan dari Google tidak masuk."
        actions={sitemap.data && <Badge>{sitemap.data.length} alamat</Badge>}
      />
      {!base && (
        <div className="border-b border-line px-5 py-4">
          <Alert tone="info">Isi Alamat website di tab Pengaturan umum agar sitemap bisa dibaca Google di {"<alamat website>"}/sitemap.xml.</Alert>
        </div>
      )}
      {sitemap.isPending ? (
        <TableSkeleton cols={3} />
      ) : sitemap.isError ? (
        <div className="p-4">
          <Alert tone="danger">{errorMessage(sitemap.error)}</Alert>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {sitemap.data.map((entry) => (
            <li key={entry.path} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
              <span className="w-24 shrink-0 text-xs text-ink-faint">{SITEMAP_TYPES[entry.type]}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-ink" title={entry.loc ?? entry.path}>
                {entry.loc ?? entry.path}
              </span>
              <span className="hidden shrink-0 text-xs text-ink-faint tabular-nums sm:block">{entry.lastmod ? formatDate(entry.lastmod) : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
