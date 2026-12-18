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

/** Disisipkan sebelum grup Tim: menu CMS (konten website tenant). */
const websiteGroup: NavGroup = {
  title: "CMS",
  items: [
    {
      label: "Profil Perusahaan",
      description: "Nama, kontak, WhatsApp, jam buka, dan lokasi yang tampil di website.",
      href: "/website/profile",
      icon: "building",
      module: "company_profile",
      permission: "company_profile.view",
    },
    {
      label: "Layanan",
      description: "Daftar layanan usaha beserta gambar, harga, dan urutan tampil.",
      href: "/website/services",
      icon: "briefcase",
      module: "services",
      permission: "services.view",
    },
    {
      label: "Portofolio",
      description: "Hasil kerja beserta galeri foto, dikelompokkan per kategori.",
      href: "/website/portfolio",
      icon: "grid",
      module: "portfolio",
      permission: "portfolio.view",
    },
    {
      label: "Artikel",
      description: "Tulis tips dan berita usaha, lalu tayangkan sekarang atau terjadwal.",
      href: "/website/articles",
      icon: "fileText",
      module: "articles",
      permission: "articles.view",
    },
    {
      label: "SEO",
      description: "Atur judul dan deskripsi website di Google dan saat dibagikan.",
      href: "/website/seo",
      icon: "search",
      module: "seo",
      permission: "seo.view",
    },
    {
      label: "Media",
      description: "Simpan foto dan file untuk dipakai di website.",
      href: "/website/media",
      icon: "image",
      module: "media",
      permission: "media.view",
    },
  ],
};
/** Menu penjualan: customer, penawaran, proyek. */
const salesGroup: NavGroup = {
  title: "Penjualan",
  items: [
    {
      label: "Customer",
      description: "Calon customer dan customer, lengkap dengan kontak dan sumber lead.",
      href: "/customers",
      icon: "user",
      module: "customers",
      permission: "customers.view",
    },
    {
      label: "Penawaran",
      description: "Buat penawaran harga, unduh PDF, dan catat jawaban customer.",
      href: "/quotations",
      icon: "receipt",
      module: "quotations",
      permission: "quotations.view",
    },
    {
      label: "Proyek",
      description: "Pekerjaan yang sedang dan sudah dikerjakan beserta nilai kontraknya.",
      href: "/projects",
      icon: "tool",
      module: "projects",
      permission: "projects.view",
    },
  ],
};
/** Menu keuangan: invoice, pembayaran, pengeluaran, daftar akun. */
const financeGroup: NavGroup = {
  title: "Keuangan",
  items: [
    {
      label: "Invoice",
      description: "Tagih customer per proyek atau termin, unduh PDF, dan pantau yang belum lunas.",
      href: "/invoices",
      icon: "fileText",
      module: "finance",
      permission: "invoices.view",
    },
    {
      label: "Pembayaran",
      description: "Uang masuk dari customer beserta bukti transfernya.",
      href: "/payments",
      icon: "arrowDownLeft",
      module: "finance",
      permission: "payments.view",
    },
    {
      label: "Pengeluaran",
      description: "Catat biaya seperti bensin, upah, dan material, per proyek bila perlu.",
      href: "/expenses",
      icon: "wallet",
      module: "finance",
      permission: "expenses.view",
    },
    {
      label: "Daftar Akun",
      description: "Kas & bank, jenis pendapatan, dan pos biaya yang dipakai saat mencatat.",
      href: "/accounts",
      icon: "book",
      module: "finance",
      permission: "accounts.manage",
    },
  ],
};
tenantNavigation.splice(1, 0, salesGroup, financeGroup, websiteGroup);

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

/**
 * Halaman tujuan setelah pindah usaha: tetap di halaman yang sama agar hanya datanya
 * yang berganti. Halaman detail/form (misalnya /website/services/12) milik usaha lama,
 * jadi kembali ke daftarnya. Halaman Kelola Platform tidak bergantung usaha.
 */
export function pathAfterTenantSwitch(pathname: string): string {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return pathname;

  const hrefs = tenantNavigation.flatMap((group) => group.items.map((item) => item.href));
  const match = hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];

  return match ?? "/dashboard";
}
