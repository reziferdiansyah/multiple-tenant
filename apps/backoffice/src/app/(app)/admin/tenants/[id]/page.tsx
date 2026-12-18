"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { Icon } from "@/components/ui/icon";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import {
  adminApi,
  useAdminMutation,
  useAdminTenant,
  useTenantApiKeys,
  useTenantDomains,
  useTenantModules,
  useTenantWebsite,
  type TenantWebsiteSync,
} from "@/features/admin/api";
import { TenantStatusBadge } from "@/features/admin/tenant-status-badge";
import { ApiError } from "@/lib/api";
import { errorMessage, formatDateTime } from "@/lib/format";
import type { AdminTenant, TenantApiKey, TenantDomain, TenantModuleState } from "@/lib/types";

const tabs = [
  { id: "profil", label: "Profil" },
  { id: "domain", label: "Domain" },
  { id: "modul", label: "Modul" },
  { id: "api-key", label: "API Key" },
  { id: "website", label: "Website" },
] as const;
type TabId = (typeof tabs)[number]["id"];

export default function AdminTenantDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const tenant = useAdminTenant(id);
  const [tab, setTab] = useState<TabId>("profil");

  return (
    <>
      {tenant.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : tenant.isError ? (
        <Alert tone="danger">{errorMessage(tenant.error)}</Alert>
      ) : (
        <>
          <PageHeader
            backHref="/admin/tenants"
            title={tenant.data.name}
            badge={<TenantStatusBadge status={tenant.data.status} />}
          />

          {/* Tab bisa digeser di HP */}
          <div className="-mx-4 mb-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Pengaturan usaha">
            <div className="flex gap-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={
                    "-mb-px min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors " +
                    (tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-ink-muted hover:text-ink")
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div role="tabpanel">
            {tab === "profil" && <ProfileTab key={tenant.data.id} tenant={tenant.data} />}
            {tab === "domain" && <DomainTab tenantId={id} />}
            {tab === "modul" && <ModuleTab tenantId={id} />}
            {tab === "api-key" && <ApiKeyTab tenantId={id} />}
            {tab === "website" && <WebsiteTab tenantId={id} />}
          </div>
        </>
      )}
    </>
  );
}

function ProfileTab({ tenant }: { tenant: AdminTenant }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: tenant.name,
    business_type: tenant.business_type ?? "",
    status: tenant.status,
    timezone: tenant.timezone,
  });
  const save = useAdminMutation(() => adminApi.updateTenant(tenant.id, { ...form, business_type: form.business_type || null }));
  const error = save.error instanceof ApiError ? save.error : null;

  return (
    <Card>
      <CardHeader icon="building" title="Profil usaha" description={`Slug: ${tenant.slug} (tidak bisa diubah)`} />
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined, { onSuccess: () => toast.success("Profil usaha disimpan") });
        }}
      >
        {save.isError && !error?.errors.name && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama usaha" error={error?.field("name")}>
            {(p) => <Input {...p} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <Field label="Jenis usaha" error={error?.field("business_type")}>
            {(p) => <Input {...p} value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} />}
          </Field>
          <Field label="Zona waktu" error={error?.field("timezone")} hint="Dipakai untuk tanggal dan penomoran dokumen.">
            {(p) => (
              <Select {...p} value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
                <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
              </Select>
            )}
          </Field>
          <Field label="Status" error={error?.field("status")} hint="Usaha yang dinonaktifkan tidak bisa dibuka anggotanya dan website-nya.">
            {(p) => (
              <Select {...p} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AdminTenant["status"] })}>
                <option value="active">Aktif</option>
                <option value="suspended">Dinonaktifkan</option>
              </Select>
            )}
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>
            Simpan profil
          </Button>
        </div>
      </form>
    </Card>
  );
}

function DomainTab({ tenantId }: { tenantId: number }) {
  const toast = useToast();
  const domains = useTenantDomains(tenantId);
  const [domain, setDomain] = useState("");
  const add = useAdminMutation(() => adminApi.addDomain(tenantId, { domain: domain.trim().toLowerCase() }));
  const makePrimary = useAdminMutation((domainId: number) => adminApi.makePrimary(tenantId, domainId));
  const remove = useAdminMutation((domainId: number) => adminApi.removeDomain(tenantId, domainId));
  const [removing, setRemoving] = useState<TenantDomain | null>(null);
  const addError = add.error instanceof ApiError ? add.error.field("domain") ?? add.error.message : add.isError ? errorMessage(add.error) : undefined;

  return (
    <Card>
      <CardHeader icon="globe" title="Domain website" description="Alamat website usaha ini. Domain utama dipakai untuk tautan resmi." />
      <form
        className="flex flex-col gap-2 border-b border-line p-5 sm:flex-row sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(undefined, {
            onSuccess: () => {
              toast.success("Domain ditambahkan", domain.trim().toLowerCase());
              setDomain("");
            },
          });
        }}
      >
        <div className="flex-1">
          <Field label="Tambah domain" error={addError}>
            {(p) => <Input {...p} required placeholder="contoh: emodbor.com" value={domain} onChange={(e) => setDomain(e.target.value)} />}
          </Field>
        </div>
        <Button type="submit" loading={add.isPending} className="sm:mt-6">
          Tambah
        </Button>
      </form>


      {domains.isPending ? (
        <TableSkeleton rows={2} cols={2} />
      ) : domains.data?.length === 0 ? (
        <p className="p-5 text-sm text-ink-muted">Belum ada domain. Tambahkan domain website usaha ini di atas.</p>
      ) : (
        <ul className="divide-y divide-line">
          {domains.data?.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
              <Icon name="globe" className="h-4 w-4 text-ink-faint" />
              <span className="min-w-0 flex-1 truncate font-medium text-ink">{d.domain}</span>
              {d.is_primary ? (
                <Badge tone="brand">Utama</Badge>
              ) : (
                <div className="flex gap-1">
                  <IconButton
                    icon="star"
                    label="Jadikan domain utama"
                    tone="brand"
                    loading={makePrimary.isPending && makePrimary.variables === d.id}
                    onClick={() =>
                      makePrimary.mutate(d.id, {
                        onSuccess: () => toast.success("Domain utama diganti", d.domain),
                        onError: (error) => toast.error("Gagal mengganti domain utama", errorMessage(error)),
                      })
                    }
                  />
                  <IconButton icon="trash" label="Hapus domain" tone="danger" onClick={() => setRemoving(d)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Hapus domain?"
        description={removing ? `Website di ${removing.domain} tidak lagi dikenali sebagai milik usaha ini.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Batal
            </Button>
            <Button variant="danger" loading={remove.isPending} onClick={() =>
                removing &&
                remove.mutate(removing.id, {
                  onSuccess: () => {
                    toast.success("Domain dihapus", removing.domain);
                    setRemoving(null);
                  },
                  onError: (error) => toast.error("Gagal menghapus domain", errorMessage(error)),
                })
              }>
              Ya, hapus
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">Domain bisa ditambahkan lagi kapan saja.</p>
      </Dialog>
    </Card>
  );
}

function ModuleTab({ tenantId }: { tenantId: number }) {
  const modules = useTenantModules(tenantId);
  if (modules.isPending) return <TableSkeleton rows={3} cols={2} />;
  if (modules.isError) return <Alert tone="danger">{errorMessage(modules.error)}</Alert>;
  return <ModuleForm key={modules.dataUpdatedAt} tenantId={tenantId} modules={modules.data} />;
}

function ModuleForm({ tenantId, modules }: { tenantId: number; modules: TenantModuleState[] }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState<string[]>(modules.filter((m) => m.is_enabled && !m.is_core).map((m) => m.slug));
  const save = useAdminMutation(() => adminApi.saveModules(tenantId, enabled));

  return (
    <Card>
      <CardHeader icon="grid" title="Modul aktif" description="Modul menentukan menu yang muncul di Backoffice usaha ini. Modul dasar selalu aktif." />
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined, { onSuccess: () => toast.success("Modul disimpan", "Menu anggota usaha ini langsung diperbarui.") });
        }}
      >
        {save.isError && <Alert tone="danger" className="mb-4">{errorMessage(save.error)}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          {modules.map((module) => (
            <div key={module.slug} className="rounded-[var(--radius-control)] border border-line p-3">
              <Checkbox
                label={module.is_core ? `${module.name} (dasar)` : module.name}
                description={module.description ?? undefined}
                checked={module.is_core || enabled.includes(module.slug)}
                disabled={module.is_core}
                onChange={() =>
                  setEnabled((s) => (s.includes(module.slug) ? s.filter((m) => m !== module.slug) : [...s, module.slug]))
                }
              />
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end">
          <Button type="submit" loading={save.isPending}>
            Simpan modul
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ApiKeyTab({ tenantId }: { tenantId: number }) {
  const toast = useToast();
  const keys = useTenantApiKeys(tenantId);
  const [name, setName] = useState("");
  const [plainKey, setPlainKey] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<TenantApiKey | null>(null);
  const create = useAdminMutation(() => adminApi.createKey(tenantId, name));
  const revoke = useAdminMutation((keyId: number) => adminApi.revokeKey(tenantId, keyId));
  const createError = create.error instanceof ApiError ? create.error.field("name") ?? create.error.message : create.isError ? errorMessage(create.error) : undefined;

  return (
    <>
      <Card>
        <CardHeader
          icon="key"
          title="API key website"
          description="Website usaha memakai API key untuk mengambil data dan mengirim formulir kontak. Simpan key di server website, jangan di kode browser."
        />
        <form
          className="flex flex-col gap-2 border-b border-line p-5 sm:flex-row sm:items-start"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate(undefined, {
              onSuccess: (result) => {
                toast.success("API key dibuat", "Salin key sekarang, karena hanya ditampilkan sekali.");
                setPlainKey(result.meta.plain_key);
                setName("");
              },
            });
          }}
        >
          <div className="flex-1">
            <Field label="Nama key baru" error={createError} hint="Contoh: Website produksi.">
              {(p) => <Input {...p} required value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
          </div>
          <Button type="submit" loading={create.isPending} className="sm:mt-6">
            Buat key
          </Button>
        </form>

        {keys.isPending ? (
          <TableSkeleton rows={2} cols={3} />
        ) : keys.data?.length === 0 ? (
          <p className="p-5 text-sm text-ink-muted">Belum ada API key.</p>
        ) : (
          <ul className="divide-y divide-line">
            {keys.data?.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                <Icon name="key" className="h-4 w-4 text-ink-faint" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{key.name}</p>
                  <p className="text-xs text-ink-muted">
                    <span className="font-mono">{key.key_prefix}…</span> · dipakai terakhir {formatDateTime(key.last_used_at)}
                  </p>
                </div>
                {key.revoked_at ? (
                  <Badge tone="neutral">Dicabut</Badge>
                ) : (
                  <IconButton icon="slash" label="Cabut API key" tone="danger" onClick={() => setRevoking(key)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={plainKey !== null} onClose={() => setPlainKey(null)} title="Salin API key sekarang" description="Key ini hanya ditampilkan sekali. Jika hilang, buat key baru dan cabut yang lama.">
        <div className="space-y-3">
          <code className="block break-all rounded-[var(--radius-control)] border border-line bg-panel p-3 font-mono text-sm text-ink">{plainKey}</code>
          <div className="flex justify-end gap-2">
            <CopyButton value={plainKey ?? ""} />
            <Button variant="secondary" onClick={() => setPlainKey(null)}>
              Selesai
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title="Cabut API key?"
        description={revoking ? `Website yang memakai key "${revoking.name}" akan langsung berhenti terhubung.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevoking(null)}>
              Batal
            </Button>
            <Button variant="danger" loading={revoke.isPending} onClick={() =>
              revoking &&
              revoke.mutate(revoking.id, {
                onSuccess: () => {
                  toast.success("API key dicabut", revoking.name);
                  setRevoking(null);
                },
              })
            }>
              Ya, cabut
            </Button>
          </>
        }
      >
        {revoke.isError ? <Alert tone="danger">{errorMessage(revoke.error)}</Alert> : <p className="text-sm text-ink-muted">Tindakan ini tidak bisa dibatalkan.</p>}
      </Dialog>
    </>
  );
}

function CopyButton({ value, label = "Salin key", copiedToast = "API key tersalin" }: { value: string; label?: string; copiedToast?: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          toast.error("Gagal menyalin otomatis", "Pilih teks key lalu salin secara manual.");
          return;
        }
        toast.success(copiedToast);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      <Icon name={copied ? "check" : "key"} />
      {copied ? "Tersalin" : label}
    </Button>
  );
}

/**
 * Sambungan revalidasi: setelah konten diubah di Backoffice, API memberi tahu website
 * agar halaman diperbarui dalam hitungan detik tanpa deploy ulang.
 */
function WebsiteTab({ tenantId }: { tenantId: number }) {
  const website = useTenantWebsite(tenantId);
  if (website.isPending) return <Skeleton className="h-64 w-full" />;
  if (website.isError) return <Alert tone="danger">{errorMessage(website.error)}</Alert>;
  return <WebsiteForm key={website.data.url ?? ""} tenantId={tenantId} sync={website.data} />;
}

function WebsiteForm({ tenantId, sync }: { tenantId: number; sync: TenantWebsiteSync }) {
  const toast = useToast();
  const [url, setUrl] = useState(sync.url ?? "");
  const [secret, setSecret] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const save = useAdminMutation(() => adminApi.updateWebsite(tenantId, url.trim() || null));
  const rotate = useAdminMutation(() => adminApi.rotateWebsiteSecret(tenantId));
  const test = useAdminMutation(() => adminApi.testWebsite(tenantId));
  const urlError = save.error instanceof ApiError ? (save.error.field("url") ?? save.error.message) : undefined;

  return (
    <>
      <div className="space-y-5">
        <Card>
          <CardHeader
            icon="globe"
            title="Sinkron ke website"
            description="Saat konten diubah di Backoffice, website diberi tahu agar halaman terkait langsung diperbarui."
            actions={
              sync.last_status && (
                <Badge tone={sync.last_status === "success" ? "success" : "danger"}>{sync.last_status === "success" ? "Terhubung" : "Gagal terakhir"}</Badge>
              )
            }
          />
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(undefined, { onSuccess: () => toast.success("URL revalidate disimpan") });
            }}
          >
            <Field label="URL revalidate website" error={urlError} hint="Endpoint di website tenant, contoh: https://emodbor.com/api/revalidate">
              {(p) => <Input {...p} type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />}
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-muted">
                Secret: {sync.has_secret ? <span className="font-medium text-ink">sudah dibuat</span> : <span className="font-medium text-warning-600">belum ada</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => (sync.has_secret ? setConfirmRotate(true) : rotate.mutate(undefined, { onSuccess: (r) => setSecret(r.meta.plain_secret) }))} loading={rotate.isPending}>
                  <Icon name="key" />
                  {sync.has_secret ? "Ganti secret" : "Buat secret"}
                </Button>
                <Button type="submit" loading={save.isPending}>
                  Simpan URL
                </Button>
              </div>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Uji sambungan" description="Kirim permintaan pembaruan semua halaman ke website sekarang." />
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm">
              {sync.last_sent_at ? (
                <>
                  <p className={sync.last_status === "success" ? "text-ink" : "text-danger-600"}>{sync.last_message}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">Terakhir dikirim {formatDateTime(sync.last_sent_at)}</p>
                </>
              ) : (
                <p className="text-ink-muted">Belum pernah dikirim.</p>
              )}
            </div>
            <Button
              variant="secondary"
              disabled={!sync.url || !sync.has_secret}
              loading={test.isPending}
              onClick={() =>
                test.mutate(undefined, {
                  onSuccess: (r) => toast.success("Website berhasil diperbarui", r.meta.message),
                  onError: (e) => toast.error("Website gagal diperbarui", e instanceof ApiError ? e.message : errorMessage(e)),
                })
              }
            >
              Kirim tes
            </Button>
          </div>
        </Card>
      </div>

      <Dialog
        open={confirmRotate}
        onClose={() => setConfirmRotate(false)}
        title="Ganti secret?"
        description="Website berhenti menerima pembaruan sampai secret baru dipasang di server website."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRotate(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={rotate.isPending}
              onClick={() =>
                rotate.mutate(undefined, {
                  onSuccess: (r) => {
                    setConfirmRotate(false);
                    setSecret(r.meta.plain_secret);
                  },
                })
              }
            >
              Ganti secret
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">Secret lama langsung tidak berlaku.</p>
      </Dialog>

      <Dialog
        open={secret !== null}
        onClose={() => setSecret(null)}
        title="Salin secret sekarang"
        description="Pasang sebagai REVALIDATE_SECRET di server website. Secret hanya ditampilkan sekali."
      >
        <div className="space-y-3">
          <code className="block break-all rounded-[var(--radius-control)] border border-line bg-panel p-3 font-mono text-sm text-ink">{secret}</code>
          <div className="flex justify-end gap-2">
            <CopyButton value={secret ?? ""} label="Salin secret" copiedToast="Secret tersalin" />
            <Button variant="secondary" onClick={() => setSecret(null)}>
              Selesai
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
