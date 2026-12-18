"use client";

import { EmptyState } from "@/components/ui/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/session";

/** Tampilkan halaman hanya jika user memiliki permission di tenant aktif. */
export function RequirePermission({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { contextStatus, can } = useSession();

  if (contextStatus !== "ready") {
    return (
      <div className="space-y-4" role="status" aria-label="Memuat">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    );
  }

  if (!can(permission)) {
    return (
      <EmptyState
        title="Anda belum punya akses ke halaman ini"
        description="Minta Owner usaha ini menambahkan hak akses ke peran Anda di menu Peran & Hak Akses."
      />
    );
  }

  return <>{children}</>;
}
