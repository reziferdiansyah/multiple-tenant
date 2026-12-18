"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EmptyState, FullPageSpinner } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { initialsOf } from "@/lib/format";
import { useSession } from "@/lib/session";

export default function SelectTenantPage() {
  const { status, me, selectTenant, logout } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "guest") router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated" || !me) return <FullPageSpinner />;

  function choose(id: number) {
    selectTenant(id);
    router.push("/dashboard");
  }

  return (
    <main className="relative flex flex-1 items-start justify-center px-4 py-16 sm:items-center">
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Pilih usaha</h1>
        <p className="mt-1.5 text-sm text-ink-muted">Halo {me.user.name}, usaha mana yang ingin Anda kelola sekarang?</p>

        {me.tenants.length === 0 ? (
          <div className="mt-8 rounded-[var(--radius-card)] border border-line bg-surface">
            <EmptyState
              title="Belum ada usaha untuk akun ini"
              description={
                me.user.is_super_admin
                  ? "Buat usaha pertama di menu Daftar Usaha."
                  : "Minta Owner usaha menambahkan Anda sebagai anggota tim."
              }
            />
          </div>
        ) : (
          <ul className="mt-8 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {me.tenants.map((tenant) => (
              <li key={tenant.id}>
                <button
                  type="button"
                  onClick={() => choose(tenant.id)}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-panel"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-sm font-semibold text-brand-700">
                    {initialsOf(tenant.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{tenant.name}</span>
                    <span className="block truncate text-xs text-ink-muted">
                      {tenant.roles.length ? `Peran: ${tenant.roles.join(", ")}` : "Akses Super Admin"}
                      {tenant.status === "suspended" && " · Dinonaktifkan"}
                    </span>
                  </span>
                  <Icon name="chevronRight" className="h-4 w-4 text-ink-faint" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-between text-sm">
          {me.user.is_super_admin ? (
            <Link href="/admin/tenants" className="font-medium text-brand-600 hover:underline">
              Kelola daftar usaha
            </Link>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="text-ink-muted hover:text-ink"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            Keluar
          </button>
        </div>
      </div>
    </main>
  );
}
