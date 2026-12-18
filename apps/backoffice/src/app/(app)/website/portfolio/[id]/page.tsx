"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { slugify, useCategories, usePortfolio } from "@/features/website/api";
import { CategoryManagerDialog } from "@/features/website/categories";
import { GalleryField, MediaField } from "@/features/website/media";
import { type SeoForm, SeoFields, seoFormFrom, seoPayload } from "@/features/website/seo-fields";
import { PUBLISH_OPTIONS, StatusCard } from "@/features/website/status-card";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { GalleryItem, Media, Portfolio, PublishStatus } from "@/lib/types";

/** /website/portfolio/new untuk membuat, /website/portfolio/{id} untuk mengubah. */
export default function PortfolioEditorPage() {
  return (
    <RequirePermission permission="portfolio.view">
      <PortfolioLoader />
    </RequirePermission>
  );
}

function PortfolioLoader() {
  const params = useParams<{ id: string }>();
  const isNew = params.id === "new";
  const portfolio = usePortfolio(isNew ? null : Number(params.id));

  if (!isNew && portfolio.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-64" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  if (portfolio.isError) return <Alert tone="danger">{errorMessage(portfolio.error)}</Alert>;

  return <PortfolioEditor key={portfolio.data?.id ?? "new"} portfolio={isNew ? null : portfolio.data!} />;
}

type Form = {
  title: string;
  slug: string;
  category_id: string;
  summary: string;
  description: string;
  client_name: string;
  location: string;
  completed_at: string;
  cover: Media | null;
  gallery: GalleryItem[];
  is_featured: boolean;
  status: PublishStatus;
  seo: SeoForm;
};

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

function PortfolioEditor({ portfolio }: { portfolio: Portfolio | null }) {
  const router = useRouter();
  const toast = useToast();
  const { can, context } = useSession();
  const categories = useCategories("portfolio-categories");
  const [managing, setManaging] = useState(false);
  const readOnly = !can(portfolio ? "portfolio.update" : "portfolio.create");

  const [form, setForm] = useState<Form>({
    title: portfolio?.title ?? "",
    slug: portfolio?.slug ?? "",
    category_id: portfolio?.category_id ? String(portfolio.category_id) : "",
    summary: portfolio?.summary ?? "",
    description: portfolio?.description ?? "",
    client_name: portfolio?.client_name ?? "",
    location: portfolio?.location ?? "",
    completed_at: portfolio?.completed_at ?? "",
    cover: portfolio?.cover ?? null,
    gallery: portfolio?.gallery ?? [],
    is_featured: portfolio?.is_featured ?? false,
    status: portfolio?.status ?? "draft",
    seo: seoFormFrom(portfolio?.seo),
  });
  const [slugTouched, setSlugTouched] = useState(portfolio !== null);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useTenantMutation((api, f: Form) => {
    const body = {
      title: f.title.trim(),
      slug: orNull(f.slug),
      category_id: f.category_id ? Number(f.category_id) : null,
      summary: orNull(f.summary),
      description: orNull(f.description),
      client_name: orNull(f.client_name),
      location: orNull(f.location),
      completed_at: orNull(f.completed_at),
      cover_media_id: f.cover?.id ?? null,
      gallery: f.gallery.map((g) => ({
        media_id: g.media.id,
        caption: orNull(g.caption ?? ""),
      })),
      is_featured: f.is_featured,
      status: f.status,
      seo: seoPayload(f.seo),
    };
    return portfolio
      ? api.fetch<{ data: Portfolio }>(`/backoffice/portfolios/${portfolio.id}`, { method: "PATCH", body })
      : api.fetch<{ data: Portfolio }>("/backoffice/portfolios", {
          method: "POST",
          body,
        });
  });
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);
  const galleryError = (error && Object.entries(error.errors).find(([key]) => key.startsWith("gallery"))?.[1]?.[0]) ?? undefined;

  const siteName = context?.tenant.name ?? "";
  const previewSlug = form.slug || slugify(form.title) || "judul-portofolio";

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(form, {
            onSuccess: (result) => {
              toast.success(
                portfolio ? "Perubahan portofolio disimpan" : "Portofolio ditambahkan",
                form.status === "published" ? "Portofolio tampil di website." : "Disimpan sebagai draf, belum tampil di website.",
              );
              if (!portfolio) router.replace(`/website/portfolio/${result.data.id}`);
            },
            onError: (e) =>
              toast.error(
                "Portofolio belum tersimpan",
                e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e),
              ),
          });
        }}
      >
        <PageHeader
          title={portfolio ? portfolio.title : "Tambah portofolio"}
          backHref="/website/portfolio"
          badge={portfolio && (portfolio.status === "published" ? <Badge tone="success">Tayang</Badge> : <Badge>Draf</Badge>)}
        />

        <fieldset disabled={readOnly} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-5">
            <Card>
              <CardHeader title="Isi portofolio" icon="grid" />
              <div className="space-y-4 p-5">
                <Field label="Judul" error={err("title")}>
                  {(props) => (
                    <Input
                      {...props}
                      required
                      maxLength={150}
                      placeholder="Sumur Bor 80 Meter, Perumahan Cibinong"
                      value={form.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setForm((f) => ({
                          ...f,
                          title,
                          slug: slugTouched ? f.slug : slugify(title),
                        }));
                      }}
                    />
                  )}
                </Field>
                <Field label="Alamat halaman" error={err("slug")} hint={`Tampil sebagai: /portofolio/${previewSlug}`}>
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={160}
                      placeholder={slugify(form.title) || "judul-portofolio"}
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                      }}
                    />
                  )}
                </Field>
                <Field label="Ringkasan" error={err("summary")} hint="1–2 kalimat untuk kartu portofolio di website.">
                  {(props) => <Textarea {...props} rows={2} maxLength={500} value={form.summary} onChange={(e) => set("summary", e.target.value)} />}
                </Field>
                <Field
                  label="Cerita pekerjaan"
                  error={err("description")}
                  hint="Kondisi awal, apa yang dikerjakan, dan hasilnya. Pisahkan paragraf dengan baris kosong."
                >
                  {(props) => <Textarea {...props} rows={8} maxLength={20000} value={form.description} onChange={(e) => set("description", e.target.value)} />}
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Galeri foto" icon="image" description="Urutan di sini sama dengan urutan di website." />
              <div className="p-5">
                <GalleryField items={form.gallery} onChange={(g) => set("gallery", g)} error={galleryError} disabled={readOnly} />
              </div>
            </Card>

            <Card>
              <CardHeader title="Tampilan di Google" icon="search" description="Atur cara portofolio ini muncul di hasil pencarian." />
              <div className="p-5">
                <SeoFields
                  value={form.seo}
                  onChange={(seo) => set("seo", seo)}
                  fallbackTitle={form.title ? `${form.title}${siteName ? ` | ${siteName}` : ""}` : ""}
                  fallbackDescription={form.summary}
                  previewUrl={`namausaha.com › portofolio › ${previewSlug}`}
                  error={error}
                  errorPrefix="seo."
                  disabled={readOnly}
                />
              </div>
            </Card>
          </div>

          <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
            <StatusCard name="status" value={form.status} options={PUBLISH_OPTIONS} onChange={(v) => set("status", v)} error={err("status")}>
              <div className="pt-2">
                <Checkbox
                  label="Jadikan unggulan"
                  description="Ditampilkan lebih dulu, misalnya di beranda website."
                  checked={form.is_featured}
                  onChange={(e) => set("is_featured", e.target.checked)}
                />
              </div>
            </StatusCard>

            <Card>
              <CardHeader title="Detail proyek" />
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
                  {can("portfolio.update") && (
                    <button type="button" onClick={() => setManaging(true)} className="cursor-pointer text-xs font-medium text-brand-600 hover:underline">
                      Kelola kategori
                    </button>
                  )}
                </div>
                <Field label="Nama klien" error={err("client_name")} hint="Opsional. Kosongkan jika klien tidak ingin disebut.">
                  {(props) => <Input {...props} maxLength={150} value={form.client_name} onChange={(e) => set("client_name", e.target.value)} />}
                </Field>
                <Field label="Lokasi" error={err("location")}>
                  {(props) => (
                    <Input {...props} maxLength={150} placeholder="Cibinong, Bogor" value={form.location} onChange={(e) => set("location", e.target.value)} />
                  )}
                </Field>
                <Field label="Tanggal selesai" error={err("completed_at")}>
                  {(props) => <Input {...props} type="date" value={form.completed_at} onChange={(e) => set("completed_at", e.target.value)} />}
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Foto sampul" />
              <div className="p-5">
                <MediaField
                  label="Foto utama"
                  hint="Tampil di daftar portofolio. Ukuran ideal 1200 × 800 piksel."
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
            <Button type="button" variant="ghost" onClick={() => router.push("/website/portfolio")} className="max-sm:flex-1">
              Batal
            </Button>
            <Button type="submit" loading={save.isPending} className="max-sm:flex-1">
              {form.status === "published" ? "Simpan & tayangkan" : "Simpan draf"}
            </Button>
          </div>
        )}
      </form>
      {/* Di luar <form> utama: dialog kategori punya form sendiri. */}
      <CategoryManagerDialog
        kind="portfolio-categories"
        open={managing}
        onClose={() => setManaging(false)}
        itemLabel="portofolio"
        canEdit={can("portfolio.update")}
      />
    </>
  );
}
