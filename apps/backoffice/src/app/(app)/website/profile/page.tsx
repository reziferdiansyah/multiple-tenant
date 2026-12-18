"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { useCompanyProfile } from "@/features/website/api";
import { MediaField } from "@/features/website/media";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CompanyProfile, Media, OpeningDay } from "@/lib/types";

const DAYS = [
  ["monday", "Senin"],
  ["tuesday", "Selasa"],
  ["wednesday", "Rabu"],
  ["thursday", "Kamis"],
  ["friday", "Jumat"],
  ["saturday", "Sabtu"],
  ["sunday", "Minggu"],
] as const;

const SOCIALS = [
  ["instagram", "Instagram", "https://instagram.com/namausaha"],
  ["facebook", "Facebook", "https://facebook.com/namausaha"],
  ["tiktok", "TikTok", "https://tiktok.com/@namausaha"],
  ["youtube", "YouTube", "https://youtube.com/@namausaha"],
  ["linkedin", "LinkedIn", "https://linkedin.com/company/namausaha"],
  ["x", "X / Twitter", "https://x.com/namausaha"],
] as const;

const LEGAL = [
  ["legal_name", "Nama badan usaha", "CV Emod Bor Sejahtera"],
  ["nib", "NIB", "Nomor Induk Berusaha"],
  ["npwp", "NPWP", ""],
] as const;

export default function CompanyProfilePage() {
  return (
    <RequirePermission permission="company_profile.view">
      <ProfileLoader />
    </RequirePermission>
  );
}

function ProfileLoader() {
  const profile = useCompanyProfile();

  if (profile.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (profile.isError) return <Alert tone="danger">{errorMessage(profile.error)}</Alert>;

  return <ProfileForm key={profile.data.updated_at ?? "new"} profile={profile.data} />;
}

type Form = {
  company_name: string;
  tagline: string;
  description: string;
  logo: Media | null;
  favicon: Media | null;
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  google_maps_url: string;
  latitude: string;
  longitude: string;
  social_links: Record<string, string>;
  legal_info: Record<string, string>;
  operating_hours: Record<string, OpeningDay>;
};

function toForm(p: CompanyProfile): Form {
  const hours: Record<string, OpeningDay> = {};
  for (const [day] of DAYS) {
    hours[day] = p.operating_hours[day] ?? { open: day !== "sunday", from: "08:00", to: "17:00" };
  }
  return {
    company_name: p.company_name ?? "",
    tagline: p.tagline ?? "",
    description: p.description ?? "",
    logo: p.logo,
    favicon: p.favicon,
    phone: p.phone ?? "",
    email: p.email ?? "",
    whatsapp: p.whatsapp ?? "",
    address: p.address ?? "",
    google_maps_url: p.google_maps_url ?? "",
    latitude: p.latitude?.toString() ?? "",
    longitude: p.longitude?.toString() ?? "",
    social_links: { ...p.social_links },
    legal_info: { ...p.legal_info },
    operating_hours: hours,
  };
}

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

function ProfileForm({ profile }: { profile: CompanyProfile }) {
  const toast = useToast();
  const { can } = useSession();
  const readOnly = !can("company_profile.update");
  const [form, setForm] = useState<Form>(() => toForm(profile));
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useTenantMutation((api, f: Form) =>
    api.fetch<{ data: CompanyProfile }>("/backoffice/company-profile", {
      method: "PUT",
      body: {
        company_name: f.company_name.trim(),
        tagline: orNull(f.tagline),
        description: orNull(f.description),
        logo_media_id: f.logo?.id ?? null,
        favicon_media_id: f.favicon?.id ?? null,
        phone: orNull(f.phone),
        email: orNull(f.email),
        whatsapp: orNull(f.whatsapp),
        address: orNull(f.address),
        google_maps_url: orNull(f.google_maps_url),
        latitude: orNull(f.latitude),
        longitude: orNull(f.longitude),
        social_links: f.social_links,
        legal_info: f.legal_info,
        operating_hours: Object.fromEntries(
          Object.entries(f.operating_hours).map(([day, h]) => [day, h.open ? { open: true, from: h.from, to: h.to } : { open: false }]),
        ),
      },
    }),
  );
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  function setDay(day: string, patch: Partial<OpeningDay>) {
    setForm((f) => ({ ...f, operating_hours: { ...f.operating_hours, [day]: { ...f.operating_hours[day], ...patch } } }));
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(form, {
          onSuccess: () => toast.success("Profil perusahaan disimpan", "Perubahan langsung tampil di website."),
          onError: (e) => toast.error("Profil belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
        });
      }}
    >
      <PageHeader title="Profil Perusahaan" description="Identitas dan kontak usaha yang tampil di website: header, footer, halaman kontak, dan tombol WhatsApp." />

      <fieldset disabled={readOnly} className="space-y-5">
        <Card>
          <CardHeader title="Identitas usaha" icon="building" />
          <div className="grid gap-5 p-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label="Nama usaha" error={err("company_name")}>
                {(props) => <Input {...props} required maxLength={150} value={form.company_name} onChange={(e) => set("company_name", e.target.value)} />}
              </Field>
              <Field label="Slogan" error={err("tagline")} hint="Satu kalimat pendek, misalnya: Ahli sumur bor sejak 2010.">
                {(props) => <Input {...props} maxLength={200} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />}
              </Field>
              <Field label="Tentang usaha" error={err("description")} hint="Tampil di halaman Tentang Kami.">
                {(props) => <Textarea {...props} rows={5} maxLength={5000} value={form.description} onChange={(e) => set("description", e.target.value)} />}
              </Field>
            </div>
            <div className="space-y-5 lg:border-l lg:border-line lg:pl-5">
              <MediaField label="Logo" hint="PNG atau WEBP dengan latar transparan lebih rapi." media={form.logo} onChange={(m) => set("logo", m)} error={err("logo_media_id")} disabled={readOnly} />
              <MediaField
                label="Ikon tab browser (favicon)"
                hint="Gambar persegi, minimal 512 × 512 piksel."
                aspect="square"
                media={form.favicon}
                onChange={(m) => set("favicon", m)}
                error={err("favicon_media_id")}
                disabled={readOnly}
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Kontak" description="Cara pelanggan menghubungi Anda." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Nomor WhatsApp" error={err("whatsapp")} hint="Dipakai untuk tombol Chat WhatsApp di website.">
              {(props) => <Input {...props} type="tel" inputMode="tel" placeholder="0812 3456 7890" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />}
            </Field>
            <Field label="Telepon" error={err("phone")}>
              {(props) => <Input {...props} type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
            </Field>
            <Field label="Email" error={err("email")}>
              {(props) => <Input {...props} type="email" placeholder="halo@namausaha.com" value={form.email} onChange={(e) => set("email", e.target.value)} />}
            </Field>
            <div className="sm:col-span-2">
              <Field label="Alamat" error={err("address")}>
                {(props) => <Textarea {...props} rows={2} maxLength={1000} value={form.address} onChange={(e) => set("address", e.target.value)} />}
              </Field>
            </div>
          </div>
        </Card>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader title="Jam operasional" description="Matikan hari libur." />
            <ul className="divide-y divide-line">
              {DAYS.map(([day, label]) => {
                const h = form.operating_hours[day];
                return (
                  <li key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                    <label className="flex w-28 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                      <input type="checkbox" checked={h.open} onChange={(e) => setDay(day, { open: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand-500)]" />
                      {label}
                    </label>
                    {h.open ? (
                      <div className="flex items-center gap-2 text-sm text-ink-muted">
                        <Input
                          type="time"
                          aria-label={`Jam buka ${label}`}
                          aria-invalid={!!err(`operating_hours.${day}.from`)}
                          value={h.from ?? ""}
                          onChange={(e) => setDay(day, { from: e.target.value })}
                          className="w-28"
                        />
                        sampai
                        <Input
                          type="time"
                          aria-label={`Jam tutup ${label}`}
                          aria-invalid={!!err(`operating_hours.${day}.to`)}
                          value={h.to ?? ""}
                          onChange={(e) => setDay(day, { to: e.target.value })}
                          className="w-28"
                        />
                      </div>
                    ) : (
                      <span className="text-sm text-ink-faint">Tutup</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Lokasi" description="Untuk peta di halaman kontak." />
            <div className="space-y-4 p-5">
              <Field label="Link Google Maps" error={err("google_maps_url")} hint="Buka Google Maps, cari usaha Anda, lalu salin link Bagikan.">
                {(props) => <Input {...props} type="url" placeholder="https://maps.app.goo.gl/..." value={form.google_maps_url} onChange={(e) => set("google_maps_url", e.target.value)} />}
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Latitude" error={err("latitude")}>
                  {(props) => <Input {...props} inputMode="decimal" placeholder="-6.4825" value={form.latitude} onChange={(e) => set("latitude", e.target.value)} />}
                </Field>
                <Field label="Longitude" error={err("longitude")}>
                  {(props) => <Input {...props} inputMode="decimal" placeholder="106.8412" value={form.longitude} onChange={(e) => set("longitude", e.target.value)} />}
                </Field>
              </div>
              <p className="text-xs text-ink-muted">Latitude dan longitude boleh dikosongkan jika sudah mengisi link Google Maps.</p>
            </div>
          </Card>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader title="Media sosial" description="Kosongkan yang tidak dipakai." />
            <div className="space-y-4 p-5">
              {SOCIALS.map(([key, label, placeholder]) => (
                <Field key={key} label={label} error={err(`social_links.${key}`)}>
                  {(props) => (
                    <Input
                      {...props}
                      type="url"
                      placeholder={placeholder}
                      value={form.social_links[key] ?? ""}
                      onChange={(e) => set("social_links", { ...form.social_links, [key]: e.target.value })}
                    />
                  )}
                </Field>
              ))}
            </div>
          </Card>

          <Card className="self-start">
            <CardHeader title="Legalitas" description="Opsional. Tampil di footer jika diisi." />
            <div className="space-y-4 p-5">
              {LEGAL.map(([key, label, placeholder]) => (
                <Field key={key} label={label} error={err(`legal_info.${key}`)}>
                  {(props) => (
                    <Input
                      {...props}
                      placeholder={placeholder}
                      maxLength={100}
                      value={form.legal_info[key] ?? ""}
                      onChange={(e) => set("legal_info", { ...form.legal_info, [key]: e.target.value })}
                    />
                  )}
                </Field>
              ))}
            </div>
          </Card>
        </div>
      </fieldset>

      {!readOnly && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center justify-end gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          {error && error.status !== 422 && <p className="mr-auto text-sm text-danger-600">{error.message}</p>}
          <Button type="submit" loading={save.isPending} className="max-sm:w-full">
            Simpan profil
          </Button>
        </div>
      )}
    </form>
  );
}
