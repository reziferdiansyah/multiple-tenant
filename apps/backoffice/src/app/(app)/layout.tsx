"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { FullPageSpinner } from "@/components/ui/feedback";
import { useSession } from "@/lib/session";

/**
 * Guard halaman Backoffice:
 * - belum login -> /login
 * - halaman /admin -> hanya Super Admin
 * - halaman tenant -> butuh tenant aktif yang valid, jika tidak -> /select-tenant
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { status, me, tenantId, contextStatus, selectTenant } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const isAdminPage = pathname.startsWith("/admin");

  const redirectTo =
    status === "guest"
      ? "/login"
      : status !== "authenticated"
        ? null
        : isAdminPage
          ? me?.user.is_super_admin
            ? null
            : "/dashboard"
          : tenantId === null
            ? "/select-tenant"
            : null;

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  // Akses tenant dicabut/tenant dinonaktifkan: kembali ke pemilihan tenant.
  useEffect(() => {
    if (!isAdminPage && contextStatus === "error") {
      selectTenant(null);
      router.replace("/select-tenant");
    }
  }, [contextStatus, isAdminPage, selectTenant, router]);

  if (status !== "authenticated" || redirectTo) return <FullPageSpinner />;

  return <AppShell>{children}</AppShell>;
}
