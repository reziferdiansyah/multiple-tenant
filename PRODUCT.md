# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Tenant Owner dan Staff** (pengguna utama): pemilik dan karyawan usaha kecil-menengah seperti Emod Bor (jasa sumur bor), jasa bubut, atau furniture. Literasi aplikasi bisnis awam: terbiasa WhatsApp dan Excel, belum pernah memakai ERP/CRM. Bekerja campuran di kantor (laptop) dan di lapangan (HP di lokasi proyek) untuk mencatat customer, pengeluaran, dan progres pekerjaan.
- **Super Admin**: pengelola platform (developer/pemilik platform) yang membuat tenant, mengatur domain, modul, dan API key.

## Product Purpose

Satu Backoffice dan satu backend untuk banyak perusahaan (tenant): mengelola konten website company profile (headless CMS + SEO) dan operasional bisnis (customer, penawaran, proyek, invoice, pembayaran, pengeluaran, laporan). Sukses berarti pemilik usaha dapat mengelola website dan operasional tanpa bantuan developer, dan platform melayani client baru tanpa membangun Backoffice baru.

## Positioning

Satu akun dapat berpindah antar beberapa usaha; setiap tenant hanya melihat modul yang diaktifkan untuknya, dan website publik tiap tenant (repo terpisah) mengambil konten serta SEO langsung dari Backoffice yang sama.

## Operating Context

- Alur bisnis tenant: lead/customer → quotation → project → invoice → payment, plus expense per proyek atau operasional.
- Akses berbasis tenant aktif: user memilih tenant, menu tampil sesuai modul aktif dan permission role.
- Dipakai di laptop kantor dan HP di lapangan; layout harus nyaman di keduanya.
- Detail arsitektur: `flow.md`, `docs/architecture/analysis.md`, `docs/roadmap/mvp-features.md`.

## Capabilities and Constraints

- Backoffice: Next.js + TypeScript + Tailwind, **full custom** (tanpa template dashboard, admin panel, maupun UI kit siap pakai; lihat `docs/architecture/best-practices.md` §2.3).
- Bahasa antarmuka: **Bahasa Indonesia saja**.
- Istilah: tenant (perusahaan pengguna platform), customer (pelanggan tenant), member/anggota (user yang login ke Backoffice). Lihat glosarium di `docs/architecture/analysis.md`.
- Belum ada: portal customer, dark mode, multi-bahasa.

## Brand Commitments

- Nama sementara: **InovasiWeb Hub**, tagline **ONE PLATFORM • MULTIPLE BUSINESSES**. Belum ada logo atau warna resmi.
- Backoffice memakai gaya **standar dashboard yang netral** (keputusan user, 2026-12-18): familiar, tenang, dan setiap menu mudah dipahami orang awam. Bukan dunia visual yang eksperimental. Referensi gaya dari user: DropX Admin (preview.themewagon.com/dropx-admin), yaitu sidebar putih, latar abu sangat muda, kartu putih berbayang halus, aksen oranye, font Geist. Dipakai sebagai acuan visual saja; kodenya tetap ditulis sendiri, tidak menyalin template.

## Evidence on Hand

- Tenant pilot: Emod Bor (emodbor.com). Belum ada data, testimoni, atau metrik nyata; jangan mengarang angka atau klaim.

## Product Principles

1. Jelas untuk orang awam: bahasa sederhana, satu tindakan utama per layar, tanpa jargon teknis.
2. Tenant aktif selalu terlihat; tidak pernah ada keraguan sedang bekerja di usaha mana.
3. Sama baiknya di HP lapangan dan laptop kantor.
4. Tampilkan hanya yang boleh dan perlu: menu mengikuti modul aktif dan permission.
5. Data keuangan dan akses diperlakukan hati-hati: aksi berisiko selalu dikonfirmasi.

## Accessibility & Inclusion

- Target WCAG 2.2 AA: kontras teks minimal 4.5:1, fokus keyboard terlihat, label pada setiap input, target sentuh minimal 44px di HP.
