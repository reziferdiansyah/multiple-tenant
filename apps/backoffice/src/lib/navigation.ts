import type { IconName } from "@/components/ui/icon";

export type NavItem = {
  label: string;
  /** Satu kalimat sederhana: untuk apa menu ini. Tampil di dashboard dan judul halaman. */
  description: string;
  href: string;
  icon: IconName;
  /** Modul yang harus aktif pada tenant. */
  module?: string;
  /** Permission yang harus dimiliki user. */
  permission?: string;
};

export type NavGroup = { title: string; items: NavItem[] };

/**
 * Menu tenant, dikelompokkan agar mudah dipahami. Item tampil hanya jika modul
 * aktif DAN user memiliki permission (sumber: GET /backoffice/context).
 * Tambahkan item saat modul baru dibangun.
 */
export const tenantNavigation: NavGroup[] = [
  {
    title: "Utama",
    items: [
      {
        label: "Beranda",
        description: "Ringkasan usaha dan jalan pintas ke menu yang Anda pakai.",
        href: "/dashboard",
        icon: "dashboard",
        module: "dashboard",
        permission: "dashboard.view",
      },
    ],
  },
  {
    title: "Tim",
    items: [
      {
        label: "Anggota Tim",
        description: "Siapa saja yang bisa masuk ke usaha ini, dan perannya.",
        href: "/members",
        icon: "users",
        module: "access",
        permission: "users.view",
      },
      {
        label: "Peran & Hak Akses",
        description: "Atur menu apa saja yang boleh dibuka setiap peran.",
        href: "/roles",
        icon: "shield",
        module: "access",
        permission: "roles.view",
      },
    ],
  },
];

/** Menu Super Admin (tidak membutuhkan tenant aktif). */
export const adminNavigation: NavGroup = {
  title: "Kelola Platform",
  items: [
    {
      label: "Daftar Usaha",
      description: "Buat dan atur usaha (tenant): domain, modul, dan API key website.",
      href: "/admin/tenants",
      icon: "building",
    },
  ],
};

export function visibleTenantNavigation(can: (p: string) => boolean, hasModule: (m: string) => boolean): NavGroup[] {
  return tenantNavigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => (!item.module || hasModule(item.module)) && (!item.permission || can(item.permission))),
    }))
    .filter((group) => group.items.length > 0);
}
