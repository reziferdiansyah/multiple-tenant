# MVP Features — Rencana Pengerjaan

Daftar fitur yang akan dikerjakan, dikelompokkan per milestone. Setiap fitur memuat tugas, catatan best practice khusus, dan kriteria selesai. Aturan umum ada di `docs/architecture/best-practices.md`; skema mengikuti `docs/database/erd-revision.md`.

Urutan milestone: **M0, M1, M2, M3, M4, M5**. Milestone berikutnya baru dimulai setelah kriteria selesai milestone sebelumnya terpenuhi.

---

## M0 — Foundation

### F0.1 Setup Monorepo
- **Tugas:**
  - Struktur `apps/api`, `apps/backoffice`, `docs/`.
  - Laravel (versi stabil terbaru) + Sanctum + Pest + Pint + Larastan.
  - Next.js + TypeScript + ESLint + Tailwind.
  - `.env.example` untuk kedua aplikasi, README cara menjalankan lokal.
- **Best practice:** semua berjalan native (PHP, Node, MySQL, Redis lokal) agar setup sederhana; Docker tidak diwajibkan.
- **Selesai jika:** `apps/api` dan `apps/backoffice` berjalan lokal dan terhubung ke MySQL.

### F0.2 CI
- **Tugas:** GitHub Actions dengan path filter (lint, static analysis, test, build).
- **Selesai jika:** PR yang hanya mengubah `apps/backoffice` tidak menjalankan job API, dan sebaliknya.

### F0.3 Server Dasar
- **Tugas:** VPS dengan Nginx, PHP-FPM, Node, MySQL; HTTPS melalui Cloudflare; subdomain `api.` dan `backoffice.`; backup database harian.
- **Selesai jika:** halaman health check API dan Backoffice dapat diakses via HTTPS, dan restore backup sudah diuji sekali.

---

## M1 — Tenant & Akses

### F1.1 Core Tenancy
- **Tugas:**
  - Migration `tenants`, `tenant_domains`, `tenant_users`, `tenant_settings`, `tenant_api_keys`.
  - `TenantContext`, trait `BelongsToTenant`, middleware `ResolveBackofficeTenant` dan `ResolvePublicTenant`.
- **Best practice:** trait melempar exception jika tenant context kosong; jangan pernah fallback ke semua data.
- **Selesai jika:** test membuktikan model tenant tidak dapat di-query tanpa tenant context dan tidak dapat membaca data tenant lain.

### F1.2 Authentication
- **Tugas:** login, logout, `GET /me` (user, daftar tenant, modul aktif, permission), halaman login di Backoffice, pemilih tenant aktif.
- **Best practice:** Sanctum SPA cookie; tenant aktif disimpan di frontend dan dikirim sebagai `X-Tenant-Id`, lalu divalidasi di backend setiap request.
- **Selesai jika:** user dengan dua tenant dapat berpindah tenant, dan request ke tenant yang bukan miliknya mendapat `403`.

### F1.3 RBAC & Module Registry
- **Tugas:**
  - Migration `modules`, `tenant_modules`, `roles`, `permissions`, `role_permissions`, `tenant_user_roles`.
  - Seeder module registry (modul + permission).
  - Seed role bawaan saat tenant dibuat: Owner, CMS Editor, Finance Staff, Sales Staff.
  - Middleware/trait Policy yang memeriksa modul aktif + permission.
- **Best practice:** permission global dikelola developer; tenant hanya memilih permission untuk role, tidak membuat permission baru.
- **Selesai jika:** sidebar Backoffice hanya menampilkan menu yang modulnya aktif dan permission-nya dimiliki user.

### F1.4 Tenant Management (Super Admin)
- **Tugas:** CRUD tenant, kelola domain, aktifkan modul, undang user ke tenant, buat dan cabut API key.
- **Selesai jika:** Super Admin dapat membuat tenant Emod Bor lengkap dengan owner, modul, domain, dan API key dari Backoffice.

### F1.5 User & Role Management (Tenant Owner)
- **Tugas:** list anggota tenant, undang user, ubah role, nonaktifkan anggota, edit permission role non-system.
- **Selesai jika:** Owner dapat membuat staff dengan akses terbatas, dan staff tersebut hanya melihat menu sesuai role.

### F1.6 Audit Log & Document Numbering
- **Tugas:** migration `audit_logs` dan `document_sequences`, trait `Auditable`, `DocumentNumberService`.
- **Best practice:** penomoran dalam transaction + `lockForUpdate()`.
- **Selesai jika:** test paralel (misalnya 20 request bersamaan) menghasilkan nomor unik tanpa celah.

---

## M2 — CMS & SEO Inti

### F2.1 Media Library
- **Tugas:** upload, list, hapus, edit alt text; disk `public` dan `private`; signed URL untuk file privat.
- **Selesai jika:** file tenant A tidak dapat diakses melalui endpoint tenant B, dan file privat tidak dapat dibuka tanpa signed URL.

### F2.2 Company Profile
- **Tugas:** form tunggal per tenant (identitas, kontak, WhatsApp, sosial media, jam operasional, Maps, logo, favicon).
- **Selesai jika:** perubahan di Backoffice langsung tersedia di `GET /api/v1/public/company-profile`.

### F2.3 Services
- **Tugas:** CRUD, slug otomatis (dapat diedit), gambar, harga opsional, urutan tampil (drag), status publikasi.
- **Selesai jika:** hanya service yang published muncul di public API, sesuai urutan.

### F2.4 Portfolio
- **Tugas:** CRUD, kategori, cover, galeri foto (`portfolio_images`), lokasi, tanggal, status.
- **Selesai jika:** detail portfolio publik menampilkan galeri terurut dan SEO.

### F2.5 Articles
- **Tugas:** CRUD, editor rich text, thumbnail, kategori, tags, author, draft/published, jadwal publish via `published_at`.
- **Best practice:** sanitasi HTML konten artikel di backend sebelum disimpan.
- **Selesai jika:** artikel terjadwal tidak muncul di public API sebelum waktunya.

### F2.6 SEO Global & Page-Level
- **Tugas:** form `seo_settings`; panel SEO di form service, portfolio, artikel; SEO halaman statis via `page_key`; preview tampilan Google dan social share; validasi panjang title dan description.
- **Best practice:** fallback ke SEO global dihitung di API sehingga setiap website menerima data final.
- **Selesai jika:** response detail konten publik selalu memiliki objek `seo` lengkap, meskipun konten belum diisi SEO khusus.

### F2.7 Public API & Sitemap
- **Tugas:** endpoint publik untuk company profile, services, portfolio, articles, SEO halaman statis, sitemap; rate limit per API key; cache per tenant.
- **Selesai jika:** OpenAPI publik lengkap dan request tanpa `X-Tenant-Key` valid mendapat `401`.

---

## M3 — Website Emod Bor Live

### F3.1 Integrasi Website
- **Tugas:**
  - Repo `tenant-emodbor-website` membaca API dengan `X-Tenant-Key` dari env server.
  - Halaman: Home, About, Services (list + detail), Portfolio (list + detail), Articles (list + detail), Contact.
  - Metadata API Next.js, JSON-LD (Organization/LocalBusiness, Service, Article, BreadcrumbList), `sitemap.xml`, `robots.txt`.
- **Best practice:** ISR untuk semua halaman konten; API key tidak pernah dikirim ke browser.
- **Selesai jika:** konten tampil di HTML hasil render (cek view-source), dan Lighthouse SEO serta Performance di atas 90 untuk halaman utama.

### F3.2 Revalidation Webhook
- **Tugas:** endpoint revalidate di website dengan secret; job di API yang dipanggil saat konten publish atau berubah.
- **Selesai jika:** perubahan konten di Backoffice terlihat di website dalam waktu kurang dari 1 menit tanpa deploy ulang.

### F3.3 Go-Live Emod Bor
- **Tugas:** isi konten nyata, domain `emodbor.com` via Cloudflare, daftar ke Google Search Console (manual).
- **Selesai jika:** website live, sitemap terkirim, Owner Emod Bor mampu mengubah konten sendiri.

---

## M4 — Customer & Penjualan

### F4.1 Lead Sources
- **Tugas:** CRUD lead source per tenant dengan seed default.
- **Selesai jika:** lead source yang sedang dipakai customer tidak dapat dihapus, hanya dinonaktifkan.

### F4.2 Customers
- **Tugas:** CRUD, nomor otomatis `CUS-YYYY-0001`, status (lead, prospect, customer, inactive), lead source + detail, contact channel, pencarian nama/telepon.
- **Selesai jika:** perubahan status menjadi customer mengisi `converted_at`.

### F4.3 Quotations
- **Tugas:** CRUD dengan item, perhitungan subtotal/diskon/pajak/total di backend, nomor `QT-YYYY-0001`, status (draft, sent, approved, rejected, expired), export PDF.
- **Best practice:** quotation selain draft tidak dapat diedit; untuk perubahan, duplikasi menjadi draft baru.
- **Selesai jika:** total di PDF identik dengan total di database, dan unit test perhitungan lulus.

### F4.4 Projects
- **Tugas:** CRUD project, nomor `PRJ-YYYY-0001`, aksi "Convert to Project" dari quotation approved (mengisi customer, nilai kontrak, quotation_id), status project.
- **Selesai jika:** satu quotation hanya dapat dikonversi menjadi satu project.

---

## M5 — Keuangan & Dashboard

### F5.1 Invoices
- **Tugas:** CRUD dengan item, nomor `INV-YYYY-0001`, tautan opsional ke project, status (draft, issued, partial, paid, cancelled), export PDF.
- **Best practice:** invoice issued tidak dapat diedit; koreksi dilakukan dengan cancel dan buat ulang.
- **Selesai jika:** satu project dapat memiliki beberapa invoice termin.

### F5.2 Payments
- **Tugas:** catat payment per invoice, nomor `PAY-YYYY-0001`, metode, referensi, bukti bayar (media privat).
- **Selesai jika:** status invoice otomatis menjadi partial atau paid, dan payment melebihi sisa tagihan ditolak.

### F5.3 Expenses
- **Tugas:** CRUD expense category (seed default) dan expense, nomor `EXP-YYYY-0001`, project opsional, lampiran privat.
- **Selesai jika:** expense dapat difilter per project, kategori, dan rentang tanggal.

### F5.4 Dashboard & Laporan Sederhana
- **Tugas:**
  - Ringkasan: total customer, lead, project berjalan dan selesai, quotation, invoice outstanding.
  - Cash flow per bulan: cash in (payments), cash out (expenses), net.
  - Profitabilitas per project: `contract_value` dikurangi total expense project.
  - Performa lead source: jumlah lead dan konversi per sumber.
- **Best practice:** query agregat langsung di SQL dengan filter tenant dan rentang tanggal; belum perlu tabel ringkasan.
- **Selesai jika:** angka dashboard cocok dengan perhitungan manual dari data uji.

---

## Setelah MVP

Dikerjakan hanya setelah ada kebutuhan nyata dari tenant:

- RAB dengan revisi dan approval.
- SPK dengan PDF dan penanggung jawab.
- Project progress dengan foto.
- Testimonials, galleries, menus.
- Redirect management (otomatis saat slug berubah).
- Module settings per tenant.
- Integrasi Google Search Console dan Google Analytics.
- Employee, payroll, inventory, accounting.
