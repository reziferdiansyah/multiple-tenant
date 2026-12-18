"use client";

import Link from "next/link";
import { RequirePermission } from "@/components/layout/require-permission";
import { Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { visibleTenantNavigation } from "@/lib/navigation";
import { useSession } from "@/lib/session";

export default function DashboardPage() {
  return (
    <RequirePermission permission="dashboard.view">
      <Dashboard />
    </RequirePermission>
  );
}

function Dashboard() {
  const { me, tenantId, context, can, hasModule } = useSession();
  const shortcuts = visibleTenantNavigation(can, hasModule)
    .flatMap((group) => group.items)
    .filter((item) => item.href !== "/dashboard");
  const firstName = me?.user.name.split(" ")[0] ?? "";
  const myRoles = me?.user.is_super_admin ? "Super Admin" : me?.tenants.find((t) => t.id === tenantId)?.roles.join(", ");

  return (
    <>
      <PageHeader title="Beranda" description={`Selamat datang, ${firstName}. Anda sedang mengelola ${context?.tenant.name}.`} />

      <section aria-labelledby="shortcut-title" className="mb-6">
        <h2 id="shortcut-title" className="sr-only">
          Menu yang bisa Anda buka
        </h2>
        {shortcuts.length === 0 ? (
          <Card className="px-5 py-6 text-sm text-ink-muted">Peran Anda saat ini hanya dapat membuka Beranda.</Card>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
            {shortcuts.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex h-full flex-col items-center gap-1.5 rounded-[var(--radius-card)] border border-line bg-surface px-3 py-5 text-center shadow-[var(--shadow-raised)] transition-colors hover:border-brand-500/30 hover:bg-brand-50/40"
                >
                  <Icon name={item.icon} className="mb-1 h-5 w-5 text-ink-muted" />
                  <span className="text-sm font-semibold text-ink">{item.label}</span>
                  <span className="text-xs text-pretty text-ink-muted">{item.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <Card>
          <CardHeader icon="building" title="Usaha aktif" />
          <dl className="divide-y divide-line text-sm">
            {[
              ["Nama usaha", context?.tenant.name],
              ["Peran Anda", myRoles],
              ["Zona waktu", context?.tenant.timezone],
              ["Mata uang", context?.tenant.currency],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 px-5 py-3">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="text-right font-medium text-ink">{value ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader icon="grid" title="Ringkasan usaha" />
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-panel text-ink-muted">
              <Icon name="dashboard" className="h-5 w-5" />
            </span>
            <p className="font-medium text-ink">Belum ada data untuk diringkas</p>
            <p className="max-w-sm text-sm text-ink-muted">
              Jumlah customer, proyek berjalan, invoice belum lunas, dan kas akan tampil di sini setelah modul bisnis aktif.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
