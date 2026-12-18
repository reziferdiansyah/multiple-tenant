"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Alert, Badge, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { slugify, useService } from "@/features/website/api";
import { MediaField } from "@/features/website/media";
import { type SeoForm, SeoFields, seoFormFrom, seoPayload } from "@/features/website/seo-fields";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Media, PublishStatus, Service } from "@/lib/types";

/** /website/services/new untuk membuat, /website/services/{id} untuk mengubah. */
export default function ServiceEditorPage() {
  return (
    <RequirePermission permission="services.view">
      <ServiceLoader />
    </RequirePermission>
  );
}

function ServiceLoader() {
  const params = useParams<{ id: string }>();
  const isNew = params.id === "new";
  const service = useService(isNew ? null : Number(params.id));

  if (!isNew && service.isPending) {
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
  if (service.isError) return <Alert tone="danger">{errorMessage(service.error)}</Alert>;

  return <ServiceEditor key={service.data?.id ?? "new"} service={isNew ? null : service.data!} />;
}

type Form = {
  name: string;
  slug: string;
  short_description: string;
  description: string;
  image: Media | null;
  price: string;
  price_label: string;
  status: PublishStatus;
  seo: SeoForm;
};

function ServiceEditor({ service }: { service: Service | null }) {
  const router = useRouter();
  const toast = useToast();
  const { can, context } = useSession();
  const readOnly = !can(service ? "services.update" : "services.create");

  const [form, setForm] = useState<Form>({
    name: service?.name ?? "",
    slug: service?.slug ?? "",
    short_description: service?.short_description ?? "",
    description: service?.description ?? "",
    image: service?.image ?? null,
    price: service?.price ? String(Number(service.price)) : "",
    price_label: service?.price_label ?? "",
    status: service?.status ?? "draft",
    seo: seoFormFrom(service?.seo),
  });
  /** Slug ikut nama selama belum diubah manual (hanya untuk layanan baru). */
  const [slugTouched, setSlugTouched] = useState(service !== null);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useTenantMutation((api, f: Form) => {
    const body = {
      name: f.name.trim(),
      slug: f.slug.trim() || null,
      short_description: f.short_description.trim() || null,
      description: f.description.trim() || null,
      image_media_id: f.image?.id ?? null,
      price: f.price.trim() === "" ? null : f.price.trim(),
      price_label: f.price_label.trim() || null,
      status: f.status,
      seo: seoPayload(f.seo),
    };
    return service
      ? api.fetch<{ data: Service }>(`/backoffice/services/${service.id}`, { method: "PATCH", body })
      : api.fetch<{ data: Service }>("/backoffice/services", { method: "POST", body });
  });
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  const siteName = context?.tenant.name ?? "";
  const previewSlug = form.slug || slugify(form.name) || "nama-layanan";

  function submit(status: PublishStatus) {
    const next = { ...form, status };
    setForm(next);
    save.mutate(next, {
      onSuccess: (result) => {
        toast.success(service ? "Perubahan layanan disimpan" : "Layanan ditambahkan", status === "published" ? "Layanan tampil di website." : "Disimpan sebagai draf, belum tampil di website.");
        if (!service) router.replace(`/website/services/${result.data.id}`);
      },
      onError: (e) => toast.error("Layanan belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(form.status);
      }}
    >
      <PageHeader
        title={service ? service.name : "Tambah layanan"}
        backHref="/website/services"
        badge={service && (service.status === "published" ? <Badge tone="success">Tayang</Badge> : <Badge>Draf</Badge>)}
      />

      <fieldset disabled={readOnly} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Isi layanan" icon="briefcase" />
            <div className="space-y-4 p-5">
              <Field label="Nama layanan" error={err("name")}>
                {(props) => (
                  <Input
                    {...props}
                    required
                    maxLength={150}
                    placeholder="Bor Sumur Dalam"
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugify(name) }));
                    }}
                  />
                )}
              </Field>
              <Field label="Alamat halaman" error={err("slug")} hint={`Tampil sebagai: /layanan/${previewSlug}`}>
                {(props) => (
                  <Input
                    {...props}
                    maxLength={160}
                    placeholder={slugify(form.name) || "bor-sumur-dalam"}
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                    }}
                  />
                )}
              </Field>
              <Field label="Ringkasan" error={err("short_description")} hint="1–2 kalimat untuk kartu layanan di website.">
                {(props) => <Textarea {...props} rows={2} maxLength={500} value={form.short_description} onChange={(e) => set("short_description", e.target.value)} />}
              </Field>
              <Field label="Penjelasan lengkap" error={err("description")} hint="Tampil di halaman detail layanan. Pisahkan paragraf dengan baris kosong.">
                {(props) => <Textarea {...props} rows={9} maxLength={20000} value={form.description} onChange={(e) => set("description", e.target.value)} />}
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Tampilan di Google" icon="search" description="Atur cara layanan ini muncul di hasil pencarian." />
            <div className="p-5">
              <SeoFields
                value={form.seo}
                onChange={(seo) => set("seo", seo)}
                fallbackTitle={form.name ? `${form.name}${siteName ? ` | ${siteName}` : ""}` : ""}
                fallbackDescription={form.short_description}
                previewUrl={`namausaha.com › layanan › ${previewSlug}`}
                error={error}
                errorPrefix="seo."
                disabled={readOnly}
              />
            </div>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
          <Card>
            <CardHeader title="Status" />
            <div className="space-y-2 p-5" role="radiogroup" aria-label="Status layanan">
              {(
                [
                  ["published", "Tayang", "Tampil di website."],
                  ["draft", "Draf", "Disimpan, belum tampil di website."],
                ] as const
              ).map(([value, label, hint]) => (
                <label
                  key={value}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border px-3 py-2.5 transition-colors",
                    form.status === value ? "border-brand-500 bg-brand-50" : "border-line hover:bg-panel",
                  )}
                >
                  <input type="radio" name="status" value={value} checked={form.status === value} onChange={() => set("status", value)} className="mt-0.5 accent-[var(--color-brand-500)]" />
                  <span>
                    <span className="block text-sm font-medium text-ink">{label}</span>
                    <span className="block text-xs text-ink-muted">{hint}</span>
                  </span>
                </label>
              ))}
              {err("status") && <p className="text-xs text-danger-600">{err("status")}</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Gambar" />
            <div className="p-5">
              <MediaField label="Gambar utama" hint="Ukuran ideal 1200 × 800 piksel." media={form.image} onChange={(m) => set("image", m)} error={err("image_media_id")} disabled={readOnly} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Harga" description="Opsional." />
            <div className="space-y-4 p-5">
              <Field label="Harga mulai (Rp)" error={err("price")}>
                {(props) => <Input {...props} type="number" min={0} step="any" inputMode="numeric" placeholder="1500000" value={form.price} onChange={(e) => set("price", e.target.value)} />}
              </Field>
              <Field label="Keterangan harga" error={err("price_label")} hint="Contoh: per meter, mulai dari, hubungi kami.">
                {(props) => <Input {...props} maxLength={100} value={form.price_label} onChange={(e) => set("price_label", e.target.value)} />}
              </Field>
            </div>
          </Card>
        </div>
      </fieldset>

      {!readOnly && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          {error && error.status !== 422 && <p className="mr-auto text-sm text-danger-600">{error.message}</p>}
          <Button type="button" variant="ghost" onClick={() => router.push("/website/services")} className="max-sm:flex-1">
            Batal
          </Button>
          <Button type="submit" loading={save.isPending} className="max-sm:flex-1">
            {form.status === "published" ? "Simpan & tayangkan" : "Simpan draf"}
          </Button>
        </div>
      )}
    </form>
  );
}
