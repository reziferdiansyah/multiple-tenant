# Analisis Arsitektur — Central Multi-Tenant Platform

Acuan: `flow.md` dan `erd.png`. Dokumen ini merangkum evaluasi arsitektur, ERD, masalah yang ditemukan, rekomendasi, dan urutan implementasi MVP. Detail perubahan skema ada di `docs/database/erd-revision.md`.

---

## Glosarium

Istilah berikut dipakai secara konsisten di seluruh dokumen, kode, dan database. `flow.md` dan `erd.png` memakai kata "client" untuk dua arti berbeda; dokumen ini memisahkannya.

- **Platform** — Central Platform secara keseluruhan: Laravel API, Backoffice, dan database terpusat.
- **Super Admin** — pengelola platform (pemilik/developer platform). Dapat mengakses semua tenant.
- **Tenant** — perusahaan yang memakai platform, contoh Emod Bor, Jasa Bubut, Furniture. Disimpan di tabel `tenants`. Di `flow.md` sering disebut "client".
- **Tenant user** — orang yang login ke Backoffice atas nama tenant (Tenant Owner atau Staff). Disimpan di `users` dan dihubungkan ke tenant melalui `tenant_users`.
- **Tenant Owner** — pemilik perusahaan tenant, mengelola user, role, konten, dan data bisnis tenant.
- **Staff** — tenant user dengan akses terbatas sesuai role, contoh CMS Editor, Finance Staff, Sales Staff.
- **Customer** — pelanggan atau calon pelanggan milik tenant, contoh orang yang memesan sumur bor ke Emod Bor. Tidak login ke sistem. Disimpan di tabel `customers` (di `erd.png` bernama `clients`).
- **Lead** — customer yang baru bertanya dan belum menerima penawaran. Status customer: lead, prospect, customer, inactive.
- **Lead source** — sumber pertama customer mengenal tenant, contoh Facebook atau Google Maps.
- **Contact channel** — media yang dipakai customer untuk menghubungi tenant, contoh WhatsApp.
- **Tenant website** — website publik milik tenant, contoh `emodbor.com`, dengan repository sendiri dan mengambil data dari public API. Di `flow.md` disebut "website client"; repository-nya dinamai `tenant-<nama>-website`.
- **Backoffice** — aplikasi Next.js tempat Super Admin dan tenant user mengelola data.
- **Public API** — endpoint `/api/v1/public/...` yang dibaca tenant website, diautentikasi dengan API key tenant.
- **Module** — kelompok fitur yang dapat diaktifkan per tenant, contoh CMS, Customers, Invoices.

---

## 1. Ringkasan Arsitektur

- **Pola:** Modular Monolith. Laravel REST API (`/api/v1`) dengan Sanctum, RBAC, dan Laravel Policies.
- **Backoffice:** Next.js + TypeScript dalam monorepo yang sama dengan API, tetapi di-build dan di-deploy terpisah.
- **Website tenant:** satu repository per tenant (Next.js), hanya mengonsumsi REST API, tidak pernah mengakses database.
- **Tenancy:** Shared Database + Shared Schema + `tenant_id`. Isolasi melalui middleware, tenant context, global scope, policy, validasi relasi, dan automated test.
- **Dua domain bisnis:**
  - CMS dan SEO — dibaca publik oleh website tenant.
  - Business dan Finance — privat, hanya melalui Backoffice.
- **Pilot:** Emod Bor. Tujuan akhirnya, perusahaan baru cukup dibuat sebagai tenant baru tanpa backend atau Backoffice baru.

Arah arsitektur sudah tepat untuk satu developer: biaya operasional rendah, deployment sederhana, dan tetap dapat dipecah per modul di kemudian hari.

---

## 2. Evaluasi ERD

### 2.1 Sudah tepat

- `tenant_users` + `tenant_user_roles`: role melekat pada keanggotaan tenant, bukan pada user global. Ini benar untuk user yang menjadi anggota lebih dari satu tenant.
- `tenant_domains` dengan `domain` unik dan `is_primary`.
- `document_sequences` untuk penomoran dokumen per tenant, jenis dokumen, dan tahun.
- `audit_logs` dengan `old_values` dan `new_values`.
- `seo_metadata` polymorphic (`seoable_type`, `seoable_id`) yang juga memiliki `tenant_id`.
- `payments` terpisah dari `invoices`, sehingga satu invoice dapat menerima beberapa pembayaran (DP, termin, pelunasan).
- `rabs.parent_rab_id` + `revision` untuk histori revisi RAB tanpa menimpa data lama.
- `expenses.project_id` nullable untuk membedakan biaya proyek dan biaya operasional.
- `clients` (di dokumen ini menjadi `customers`) memisahkan `lead_source_id` + `lead_source_detail` dari `contact_channel`, sesuai konsep di flow.

### 2.2 Relasi yang perlu diperbaiki

- **Relasi melingkar** antara `quotations.project_id` dan `business_projects.quotation_id`. Pertahankan satu arah saja: `business_projects.quotation_id`, karena quotation yang disetujui dikonversi menjadi project.
- **`invoices.customer_id` dan `invoices.project_id` redundan**, karena customer dapat diambil dari project. Jika tetap disimpan (misalnya untuk invoice tanpa project), wajib divalidasi bahwa `customer_id` sama dengan `project.customer_id` dan keduanya milik tenant yang sama.
- **`permissions.module` berupa string**, bukan relasi ke `modules`. Sidebar dinamis bergantung pada kecocokan permission dan modul, sehingga sebaiknya diganti menjadi `module_id`.
- **Pivot tanpa `tenant_id`** (`article_tags`, `role_permissions`, `module_settings`) dapat diterima selama tabel induknya sudah di-scope per tenant.

### 2.3 Unique constraint yang belum terlihat

Daftar lengkap ada di `docs/database/erd-revision.md`. Yang paling penting: keanggotaan tenant, slug per tenant, nomor dokumen per tenant, satu company profile per tenant, satu SEO metadata per konten, dan satu redirect per source path.

---

## 3. Potensi Masalah, Inkonsistensi, dan Kekurangan

### 3.1 Kritis

1. **Resolusi tenant di public API.** Flow menyebut tenant ditentukan dari domain. Namun website Next.js dengan SSR/ISR memanggil `api.domainkamu.com` dari server, sehingga header `Host` selalu domain API, bukan `emodbor.com`. Resolusi berbasis domain tidak akan berfungsi. Solusinya: API key per tenant (disimpan dalam bentuk hash) yang dikirim lewat header `X-Tenant-Key` dari environment server website, tidak pernah diekspos ke browser.
2. **Tenant context di Backoffice.** Header `X-Tenant-Id` boleh digunakan, asalkan setiap request divalidasi terhadap `tenant_users` (keanggotaan aktif). Ini sesuai aturan flow bahwa `tenant_id` dari frontend tidak boleh dipercaya begitu saja.
3. **Super Admin belum terwakili di ERD.** Pendekatan paling sederhana adalah kolom `users.is_super_admin`, lalu bypass authorization melalui `Gate::before`.
4. **File privat bercampur dengan media publik.** `payments.proof_file` dan `expenses.attachment` adalah dokumen keuangan, sehingga harus disimpan di disk privat dan diakses melalui signed URL. Tabel `media` belum memiliki kolom `disk` atau `visibility`.
5. **Kepemilikan pengaturan modul bertentangan.** Bagian 4.1 menyebut Super Admin yang mengaktifkan modul, sedangkan bagian 5 menyebut Tenant Owner. Usulan untuk MVP: Super Admin menentukan modul tenant, Tenant Owner mengelola role dan permission di dalam modul yang aktif.

### 3.2 Field di flow.md yang tidak ada di ERD

- `invoice_items` — flow menyebut "item tagihan", tetapi tabelnya tidak ada.
- `services` — gambar dan harga (opsional).
- `articles` — thumbnail.
- `portfolio_projects` — kategori dan galeri foto.
- `galleries` — tidak memiliki tabel item.
- `company_profiles` — jam operasional, lokasi Google Maps, informasi legalitas.
- `customers` — nomor WhatsApp.
- `quotations` dan `business_projects` — catatan (notes).
- `rabs` — `approved_by`, serta pembeda item pekerjaan dan material pada `rab_items`.
- `spks` — penanggung jawab dan terms & conditions.
- `media` tidak terhubung ke tabel mana pun; `logo`, `favicon`, `og_image`, dan `proof_file` disimpan sebagai string path.

### 3.3 Inkonsistensi lain

- **SEO halaman statis.** Homepage dan About Us tidak memiliki model pemilik untuk relasi polymorphic. Tambahkan `page_key` pada `seo_metadata`.
- **Endpoint `GET /api/v1/seo/pages/{slug}` ambigu**, karena slug service dan slug article bisa sama. Sertakan SEO di response detail setiap konten, dan gunakan endpoint `/seo/pages/{page_key}` hanya untuk halaman statis.
- **Status project "Quotation"** tumpang tindih dengan entitas `quotations`. Hapus status tersebut dari project.
- **Tiga tempat pengaturan** (`seo_settings`, `tenant_settings`, `module_settings`). Cukup gunakan `seo_settings` untuk field terstruktur dan `tenant_settings` untuk key-value. `module_settings` belum diperlukan pada MVP.
- **Revalidation** diminta oleh flow, tetapi belum ada tempat menyimpan URL dan secret webhook website. Cukup simpan di `tenant_settings`.
- **Roadmap** menaruh tenant isolation testing dan security review di Phase 7. Keduanya harus dimulai sejak Phase 1.
- **Kolom standar** seperti `created_at`, `updated_at`, `deleted_at`, dan `created_by` tidak terlihat di sebagian besar tabel. ERD mungkin hanya diringkas, tetapi pastikan kolom tersebut ada di migration.

---

## 4. Rekomendasi Best Practice (tanpa overengineering)

- **Tenancy tanpa package berat.** Cukup:
  - `TenantContext` (singleton) yang diisi oleh middleware.
  - Trait `BelongsToTenant` berisi global scope dan pengisian otomatis `tenant_id` saat create.
  - Rule validasi `exists` yang di-scope tenant, misalnya `customer_id` harus milik tenant aktif.
- **Integritas lintas tenant.** Validasi aplikasi ditambah automated test sudah cukup. Composite foreign key `(tenant_id, id)` hanya dipertimbangkan untuk relasi keuangan jika diperlukan lapisan perlindungan tambahan.
- **Index.** Setiap tabel tenant memiliki index yang diawali `tenant_id`, misalnya `(tenant_id, status)` atau `(tenant_id, published_at)`.
- **Authentication.**
  - Backoffice menggunakan Sanctum SPA cookie. API dan Backoffice berada di root domain yang sama, sehingga `SANCTUM_STATEFUL_DOMAINS` dapat digunakan dengan aman.
  - Public API menggunakan API key per tenant dengan rate limit per key.
- **Keuangan.**
  - Nilai uang menggunakan `decimal(15,2)`, tidak pernah float.
  - Penomoran dokumen menggunakan `lockForUpdate()` pada `document_sequences` di dalam database transaction.
  - Status invoice diturunkan dari total pembayaran (unpaid, partial, paid). Tolak pembayaran yang melebihi sisa tagihan.
- **Status.** Gunakan PHP backed enum dengan kolom string, bukan MySQL ENUM, agar perubahan status tidak membutuhkan migration.
- **Role dan permission.**
  - Permission global di-seed oleh developer melalui module registry, bukan dibuat oleh tenant.
  - Saat tenant dibuat, seed role bawaan per tenant (Owner, CMS Editor, Finance Staff, Sales Staff).
- **Public API.**
  - Gunakan API Resource yang terpisah dari Backoffice agar field privat tidak bocor.
  - Hanya tampilkan konten dengan status `published` dan `published_at <= now()`.
  - Cache response publik dan hapus cache ketika konten dipublikasikan atau diubah.
- **Testing.** Sejak awal, buat helper test lintas tenant ("user tenant A tidak dapat membaca, mengubah, atau menghapus data tenant B") dan terapkan pada setiap resource.

---

## 5. Prioritas dan Urutan Implementasi MVP

Daftar MVP di flow (16 item) terlalu lebar untuk satu developer. Usulan urutan yang lebih ramping:

### M0 — Foundation
- Setup monorepo, Laravel API, Next.js Backoffice, MySQL.
- CI dengan path filter.
- Backup database, HTTPS, dan rate limit sejak awal.

### M1 — Tenant dan Akses
- Tabel: `tenants`, `tenant_domains`, `users` (dengan `is_super_admin`), `tenant_users`, `roles`, `permissions`, `role_permissions`, `tenant_user_roles`, `modules`, `tenant_modules`, `tenant_api_keys`, `tenant_settings`, `audit_logs`, `document_sequences`.
- Middleware tenant untuk Backoffice (header + validasi keanggotaan) dan public API (API key).
- Trait `BelongsToTenant` dan test isolasi tenant.
- Backoffice: login, pemilih tenant aktif, sidebar dinamis.

### M2 — CMS dan SEO Inti
- `media`, `company_profiles`, `services`, `portfolio_projects`, `articles`, `categories`, `tags`.
- `seo_settings` dan `seo_metadata` (dengan `page_key`).
- Public API dan endpoint sitemap.

### M3 — Website Emod Bor Live
- Dimajukan dari Phase 6 agar nilai bisnis segera terlihat dan kontrak API teruji lebih awal.
- Robots, JSON-LD dasar, ISR, dan webhook revalidation.

### M4 — Customer dan Penjualan
- `lead_sources`, `customers`, `quotations`, `quotation_items`, export PDF quotation.
- Konversi quotation yang disetujui menjadi `business_projects`.

### M5 — Keuangan
- `invoices`, `invoice_items`, `payments`, `expense_categories`, `expenses`.
- Dashboard sederhana: cash in dan cash out, profitabilitas proyek (`contract_value` dikurangi expense proyek), performa lead source.

### Setelah MVP (sesuai kebutuhan nyata)
- RAB dengan revisi, SPK dengan PDF, `project_progress`.
- Testimonials, galleries, menus, `seo_redirects`, `module_settings`.
- Role builder oleh Tenant Owner, integrasi Google Search Console dan Google Analytics.

**Prinsip urutan:** bangun isolasi tenant terlebih dahulu, lalu fitur yang langsung terlihat oleh publik (website tenant), baru operasional internal.
