"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { slugify, useArticle, useCategories } from "@/features/website/api";
import { ArticleStatusBadge } from "@/features/website/article-status";
import { CategoryManagerDialog } from "@/features/website/categories";
import { MediaField } from "@/features/website/media";
import { RichTextEditor } from "@/features/website/rich-text";
import { type SeoForm, SeoFields, seoFormFrom, seoPayload } from "@/features/website/seo-fields";
import { StatusCard, type StatusOption } from "@/features/website/status-card";
import { TagInput } from "@/features/website/tag-input";
import { ApiError } from "@/lib/api";
import { errorMessage, formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Article, Media } from "@/lib/types";

/** /website/articles/new untuk menulis, /website/articles/{id} untuk mengubah. */
export default function ArticleEditorPage() {
  return (
    <RequirePermission permission="articles.view">
      <ArticleLoader />
    </RequirePermission>
  );
}

function ArticleLoader() {
  const params = useParams<{ id: string }>();
  const isNew = params.id === "new";
  const article = useArticle(isNew ? null : Number(params.id));

  if (!isNew && article.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-64" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-[32rem] w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  if (article.isError) return <Alert tone="danger">{errorMessage(article.error)}</Alert>;

  return <ArticleEditor key={article.data?.id ?? "new"} article={isNew ? null : article.data!} />;
}

type Mode = "draft" | "now" | "schedule";

type Form = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category_id: string;
  tags: string[];
  cover: Media | null;
  mode: Mode;
  /** Nilai input datetime-local (waktu setempat). */
  scheduled_at: string;
  seo: SeoForm;
};

const MODE_OPTIONS: StatusOption<Mode>[] = [
  { value: "draft", label: "Draf", hint: "Disimpan, belum tampil di website." },
  { value: "now", label: "Tayang", hint: "Tampil di website." },
  { value: "schedule", label: "Jadwalkan", hint: "Tampil otomatis pada tanggal dan jam yang dipilih." },
];

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** ISO ke format input datetime-local, dalam zona waktu perangkat. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function modeOf(article: Article | null): Mode {
  if (!article || article.display_status === "draft") return "draft";
  return article.display_status === "scheduled" ? "schedule" : "now";
}

function ArticleEditor({ article }: { article: Article | null }) {
  const router = useRouter();
  const toast = useToast();
  const { can, context } = useSession();
  const categories = useCategories("article-categories");
  const [managing, setManaging] = useState(false);
  const readOnly = !can(article ? "articles.update" : "articles.create");
  const canPublish = can("articles.publish");
  /** Penulis tanpa izin tayang tidak bisa mengubah status artikel yang sudah tayang/terjadwal. */
  const statusLocked = !canPublish && article !== null && article.status === "published";

  const [form, setForm] = useState<Form>({
    title: article?.title ?? "",
    slug: article?.slug ?? "",
    excerpt: article?.excerpt ?? "",
    content: article?.content ?? "",
    category_id: article?.category_id ? String(article.category_id) : "",
    tags: article?.tags ?? [],
    cover: article?.cover ?? null,
    mode: modeOf(article),
    scheduled_at: toLocalInput(article?.display_status === "scheduled" ? article.published_at : null),
    seo: seoFormFrom(article?.seo),
  });
  const [slugTouched, setSlugTouched] = useState(article !== null);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function statusPayload(f: Form) {
    if (statusLocked) return { status: article!.status, published_at: article!.published_at };
    if (f.mode === "draft") return { status: "draft", published_at: null };
    if (f.mode === "schedule") return { status: "published", published_at: f.scheduled_at ? new Date(f.scheduled_at).toISOString() : null };
    // Tayang: pertahankan tanggal tayang lama agar urutan artikel tidak berubah.
    return { status: "published", published_at: article?.display_status === "published" ? article.published_at : null };
  }

  const save = useTenantMutation((api, f: Form) => {
    const body = {
      title: f.title.trim(),
      slug: orNull(f.slug),
      excerpt: orNull(f.excerpt),
      content: f.content || null,
      category_id: f.category_id ? Number(f.category_id) : null,
      tags: f.tags,
      cover_media_id: f.cover?.id ?? null,
      ...statusPayload(f),
      seo: seoPayload(f.seo),
    };
    return article
      ? api.fetch<{ data: Article }>(`/backoffice/articles/${article.id}`, { method: "PATCH", body })
      : api.fetch<{ data: Article }>("/backoffice/articles", { method: "POST", body });
  });
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  const siteName = context?.tenant.name ?? "";
  const previewSlug = form.slug || slugify(form.title) || "judul-artikel";
  const submitLabel = statusLocked || form.mode === "draft" ? (statusLocked ? "Simpan perubahan" : "Simpan draf") : form.mode === "schedule" ? "Simpan & jadwalkan" : "Simpan & tayangkan";

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (form.mode === "schedule" && !statusLocked && !form.scheduled_at) {
            toast.error("Pilih tanggal tayang", "Isi tanggal dan jam artikel akan tampil.");
            return;
          }
          save.mutate(form, {
            onSuccess: (result) => {
              const shown = result.data.display_status;
              toast.success(
                article ? "Perubahan artikel disimpan" : "Artikel disimpan",
                shown === "published"
                  ? "Artikel tampil di website."
                  : shown === "scheduled"
                    ? `Tampil otomatis ${formatDateTime(result.data.published_at)}.`
                    : "Disimpan sebagai draf, belum tampil di website.",
              );
              if (!article) router.replace(`/website/articles/${result.data.id}`);
            },
            onError: (e) => toast.error("Artikel belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
          });
        }}
      >
        <PageHeader
          title={article ? article.title : "Tulis artikel"}
          backHref="/website/articles"
          badge={article && <ArticleStatusBadge status={article.display_status} />}
        />

        <fieldset disabled={readOnly} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-5">
            <Card>
              <div className="space-y-4 p-5">
                <Field label="Judul" error={err("title")}>
                  {(props) => (
                    <Input
                      {...props}
                      required
                      maxLength={200}
                      placeholder="5 Tanda Sumur Bor Perlu Diservis"
                      value={form.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }));
                      }}
                      className="text-base font-medium"
                    />
                  )}
                </Field>
                <Field label="Alamat halaman" error={err("slug")} hint={`Tampil sebagai: /artikel/${previewSlug}`}>
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={210}
                      placeholder={slugify(form.title) || "judul-artikel"}
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                      }}
                    />
                  )}
                </Field>
                <div className="space-y-1.5">
                  <p id="article-content-label" className="text-sm font-medium text-ink">
                    Isi artikel
                  </p>
                  <RichTextEditor
                    value={form.content}
                    onChange={(html) => set("content", html)}
                    disabled={readOnly}
                    invalid={!!err("content")}
                    labelledBy="article-content-label"
                  />
                  {err("content") ? (
                    <p className="text-xs text-danger-600">{err("content")}</p>
                  ) : (
                    <p className="text-xs text-ink-muted">Pakai H2 untuk judul bagian agar mudah dibaca dan dipahami Google.</p>
                  )}
                </div>
                <Field label="Ringkasan" error={err("excerpt")} hint="Tampil di daftar artikel dan sebagai deskripsi di Google jika SEO dikosongkan.">
                  {(props) => <Textarea {...props} rows={3} maxLength={500} value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} />}
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Tampilan di Google" icon="search" description="Atur cara artikel ini muncul di hasil pencarian." />
              <div className="p-5">
                <SeoFields
                  value={form.seo}
                  onChange={(seo) => set("seo", seo)}
                  fallbackTitle={form.title ? `${form.title}${siteName ? ` | ${siteName}` : ""}` : ""}
                  fallbackDescription={form.excerpt}
                  previewUrl={`namausaha.com › artikel › ${previewSlug}`}
                  error={error}
                  errorPrefix="seo."
                  disabled={readOnly}
                />
              </div>
            </Card>
          </div>

          <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
            {statusLocked ? (
              <Card>
                <CardHeader title="Status" />
                <div className="space-y-2 p-5 text-sm">
                  <ArticleStatusBadge status={article!.display_status} />
                  <p className="text-ink-muted">
                    {article!.display_status === "scheduled" ? `Tampil otomatis ${formatDateTime(article!.published_at)}.` : `Tayang sejak ${formatDateTime(article!.published_at)}.`} Mengubah
                    status hanya bisa dilakukan oleh yang punya izin menayangkan artikel.
                  </p>
                </div>
              </Card>
            ) : (
              <StatusCard
                name="mode"
                value={form.mode}
                options={canPublish ? MODE_OPTIONS : MODE_OPTIONS.filter((o) => o.value === "draft")}
                onChange={(v) => set("mode", v)}
                error={err("status") ?? err("published_at")}
              >
                {form.mode === "schedule" && (
                  <Field label="Tanggal dan jam tayang">
                    {(props) => (
                      <Input
                        {...props}
                        type="datetime-local"
                        min={toLocalInput(new Date().toISOString())}
                        value={form.scheduled_at}
                        onChange={(e) => set("scheduled_at", e.target.value)}
                      />
                    )}
                  </Field>
                )}
                {!canPublish && <p className="pt-1 text-xs text-ink-muted">Anda bisa menyimpan draf. Owner atau peran dengan izin tayang yang menayangkannya.</p>}
              </StatusCard>
            )}

            <Card>
              <CardHeader title="Kategori & tag" />
              <div className="space-y-4 p-5">
                <div className="space-y-1.5">
                  <Field label="Kategori" error={err("category_id")}>
                    {(props) => (
                      <Select {...props} value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
                        <option value="">Tanpa kategori</option>
                        {(categories.data ?? []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  {can("articles.update") && (
                    <button type="button" onClick={() => setManaging(true)} className="cursor-pointer text-xs font-medium text-brand-600 hover:underline">
                      Kelola kategori
                    </button>
                  )}
                </div>
                <TagInput value={form.tags} onChange={(tags) => set("tags", tags)} disabled={readOnly} />
                {err("tags") && <p className="text-xs text-danger-600">{err("tags")}</p>}
              </div>
            </Card>

            <Card>
              <CardHeader title="Gambar sampul" />
              <div className="p-5">
                <MediaField
                  label="Gambar utama"
                  hint="Tampil di daftar artikel dan saat dibagikan. Ukuran ideal 1200 × 630 piksel."
                  media={form.cover}
                  onChange={(m) => set("cover", m)}
                  error={err("cover_media_id")}
                  disabled={readOnly}
                />
              </div>
            </Card>
          </div>
        </fieldset>

        {!readOnly && (
          <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
            {error && error.status !== 422 && <p className="mr-auto text-sm text-danger-600">{error.message}</p>}
            <Button type="button" variant="ghost" onClick={() => router.push("/website/articles")} className="max-sm:flex-1">
              Batal
            </Button>
            <Button type="submit" loading={save.isPending} className="max-sm:flex-1">
              {submitLabel}
            </Button>
          </div>
        )}
      </form>
      {/* Di luar <form> utama: dialog kategori punya form sendiri. */}
      <CategoryManagerDialog kind="article-categories" open={managing} onClose={() => setManaging(false)} itemLabel="artikel" canEdit={can("articles.update")} />
    </>
  );
}
