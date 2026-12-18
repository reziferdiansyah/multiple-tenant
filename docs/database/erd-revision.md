# Revisi ERD — Acuan Migration

Acuan: `erd.png` dan `flow.md`. Dokumen ini berisi perubahan skema yang diusulkan sebelum migration dibuat. Alasan setiap perubahan dijelaskan di `docs/architecture/analysis.md`.

Legenda: **[MVP]** dikerjakan pada MVP, **[Later]** ditunda sampai fitur terkait dikerjakan.

---

## 0. Konvensi Umum (semua tabel)

- Primary key `id` bigint unsigned auto increment.
- `created_at` dan `updated_at` di semua tabel kecuali pivot murni.
- `deleted_at` (soft delete) pada tabel master dan transaksi: customers, quotations, business_projects, invoices, payments, expenses, services, portfolio_projects, articles, media.
- `created_by` (FK users, nullable) pada tabel transaksi keuangan dan dokumen.
- Nilai uang: `decimal(15,2)`. Quantity: `decimal(12,2)`. Tidak menggunakan float.
- Status: kolom `string(30)` yang dipetakan ke PHP backed enum, bukan MySQL ENUM.
- Setiap tabel milik tenant: `tenant_id` NOT NULL, FK ke `tenants`, dan index yang diawali `tenant_id`.
- Foreign key ke data tenant: `restrictOnDelete` untuk data keuangan, `cascadeOnDelete` hanya untuk item anak (quotation_items, invoice_items, rab_items).

---

## 1. Tenant & Access

### tenants [MVP]
- Tetap: `name`, `slug` (UK), `status`.
- Tambah: `business_type` (string, nullable), `timezone` (default `Asia/Jakarta`), `currency` (default `IDR`).

### tenant_domains [MVP]
- Tetap seperti ERD.
- Tambah: `updated_at`.
- Catatan: dipakai untuk konfigurasi CORS, canonical URL, dan sitemap, bukan untuk resolusi tenant pada public API.

### tenant_api_keys [MVP] — tabel baru
- `id`, `tenant_id` (FK), `name`, `key_prefix` (string 12, index), `key_hash` (string 64, UK), `last_used_at`, `revoked_at`, timestamps.
- Plain key hanya ditampilkan sekali saat dibuat.

### users [MVP]
- Tambah: `is_super_admin` (boolean, default false), `last_login_at`, `remember_token`, `email_verified_at`.

### tenant_users [MVP]
- Tetap: `tenant_id`, `user_id`, `status`, `joined_at`.
- Tambah: unique `(tenant_id, user_id)`, `updated_at`.

### roles [MVP]
- Tetap: `tenant_id`, `name`, `slug`, `is_system`.
- `tenant_id` NOT NULL. Role bawaan di-seed per tenant saat tenant dibuat.
- Tambah: unique `(tenant_id, slug)`.

### permissions [MVP]
- Ganti: `module` (string) menjadi `module_id` (FK modules).
- Tetap: `name`, `slug` (UK, contoh `customers.view`, `customers.create`).
- Global, di-seed oleh developer.

### role_permissions [MVP]
- Tambah: unique `(role_id, permission_id)`. Kolom `id` boleh dihapus (gunakan composite PK).

### tenant_user_roles [MVP]
- Tambah: unique `(tenant_user_id, role_id)`.

### modules [MVP]
- Tambah: `sort_order`, `icon` (nullable), `is_core` (boolean; modul inti seperti Dashboard tidak dapat dinonaktifkan).

### tenant_modules [MVP]
- Tambah: unique `(tenant_id, module_id)`.

### module_settings [Later]
- Ditunda. Pengaturan per modul pada MVP disimpan di `tenant_settings` dengan key berprefiks modul, contoh `invoice.default_due_days`.

---

## 2. Tenant Settings

### tenant_settings [MVP]
- Tetap: `tenant_id`, `setting_key`, `setting_value` (json).
- Tambah: unique `(tenant_id, setting_key)`.
- Contoh key: `website.revalidate_url`, `website.revalidate_secret` (encrypted cast), `invoice.default_due_days`.

### audit_logs [MVP]
- Tetap seperti ERD.
- `tenant_id` nullable (aksi Super Admin tingkat platform).
- Tambah: `ip_address`, `user_agent`, index `(tenant_id, subject_type, subject_id)` dan `(tenant_id, created_at)`.

### document_sequences [MVP]
- Tetap: `tenant_id`, `document_type`, `document_year`, `sequence_number`.
- Tambah: unique `(tenant_id, document_type, document_year)`, timestamps.

---

## 3. CMS

### media [MVP]
- Tetap: `tenant_id`, `file_name`, `file_path`, `mime_type`, `file_size`, `alt_text`, `uploaded_by`.
- Tambah: `disk` (string, `public` atau `private`), `width`, `height` (nullable), `deleted_at`.
- File keuangan (bukti bayar, kwitansi) selalu `private`.

### company_profiles [MVP]
- Tetap: `company_name`, `tagline`, `description`, `phone`, `email`, `whatsapp`, `address`, `social_links` (json).
- Ganti: `logo` menjadi `logo_media_id`, `favicon` menjadi `favicon_media_id` (FK media, nullable).
- Tambah: `operating_hours` (json), `google_maps_url`, `latitude`, `longitude` (nullable), `legal_info` (json, nullable).
- Tambah: unique `(tenant_id)`.

### services [MVP]
- Tambah: `image_media_id` (FK media, nullable), `price` (decimal, nullable), `price_label` (string, nullable, contoh "Mulai dari").
- Tambah: unique `(tenant_id, slug)`, index `(tenant_id, status, sort_order)`.

### portfolio_projects [MVP]
- Tambah: `category_id` (FK categories, nullable), `cover_media_id` (FK media, nullable).
- Tambah: unique `(tenant_id, slug)`.

### portfolio_images [MVP] — tabel baru
- `id`, `tenant_id`, `portfolio_project_id` (FK, cascade), `media_id` (FK), `caption`, `sort_order`.

### articles [MVP]
- Tambah: `thumbnail_media_id` (FK media, nullable).
- Tambah: unique `(tenant_id, slug)`, index `(tenant_id, status, published_at)`.
- Validasi: `author_id` harus anggota tenant yang sama.

### categories [MVP]
- Tetap: `tenant_id`, `name`, `slug`, `type` (`article` atau `portfolio`).
- Tambah: unique `(tenant_id, type, slug)`.

### tags dan article_tags [MVP]
- tags: unique `(tenant_id, slug)`.
- article_tags: unique `(article_id, tag_id)`.

### testimonials [Later]
- Ganti: `client_name` menjadi `customer_name`. Tambah saat dikerjakan: `customer_title`, `rating` (nullable, hanya jika nyata), `photo_media_id`.

### galleries [Later]
- Tambah tabel `gallery_items` (`gallery_id`, `media_id`, `caption`, `sort_order`) saat dikerjakan.

### menus [Later]
- Tetap dengan `menu_items` (json). Tambah unique `(tenant_id, location)`.

---

## 4. SEO

### seo_settings [MVP]
- Tetap seperti ERD.
- Ganti: `default_og_image` menjadi `default_og_media_id`, `organization_logo` menjadi `organization_logo_media_id`.
- Tambah: `canonical_base_url`, unique `(tenant_id)`.

### seo_metadata [MVP]
- Tetap semua field SEO di ERD.
- `seoable_type` dan `seoable_id` menjadi nullable.
- Tambah: `page_key` (string, nullable) untuk halaman statis, contoh `home`, `about`, `services.index`.
- Ganti: `og_image` dan `twitter_image` menjadi `og_media_id` dan `twitter_media_id` (nullable).
- Tambah: `focus_keyword` (nullable).
- Constraint: unique `(seoable_type, seoable_id)` dan unique `(tenant_id, page_key)`. Validasi aplikasi: tepat satu dari `seoable` atau `page_key` yang terisi.

### seo_redirects [Later]
- Tambah saat dikerjakan: unique `(tenant_id, source_path)`, `is_active`.

---

## 5. Customers & Leads

### lead_sources [MVP]
- Tambah: unique `(tenant_id, slug)`, `sort_order`.
- Seed default saat tenant dibuat: Facebook, Instagram, TikTok, WhatsApp, Google Search, Google Maps, Referral, Walk-in, Other.

### customers [MVP] — rename dari `clients`
- Tabel `clients` di ERD diganti nama menjadi `customers` agar tidak tertukar dengan tenant. Lihat glosarium di `docs/architecture/analysis.md`.
- Ganti: `client_number` menjadi `customer_number`, format `CUS-YYYY-0001`.
- Tambah: `whatsapp`, `converted_at` (nullable, diisi saat status menjadi Customer), `deleted_at`, `created_by`.
- Tambah: unique `(tenant_id, customer_number)`, index `(tenant_id, status)` dan `(tenant_id, lead_source_id)`.
- `contact_channel`: string yang dipetakan ke enum (whatsapp, phone, email, walk_in, other).

---

## 6. Business Management

### quotations [MVP]
- Hapus: `project_id` (relasi melingkar).
- Tambah: `notes`, `terms`, `discount_type` (`amount` atau `percent`), `tax_rate` (nullable), `approved_at`, `created_by`, `deleted_at`.
- Tambah: unique `(tenant_id, quotation_number)`.
- Status: draft, sent, approved, rejected, expired.

### quotation_items [MVP]
- Tetap seperti ERD.
- Tambah: `sort_order`.

### business_projects [MVP]
- Ganti: `client_id` menjadi `customer_id`.
- Tetap: `quotation_id` (nullable, unique), dan kolom lain di ERD.
- Tambah: `notes`, `actual_end_date`, `created_by`, `deleted_at`.
- Tambah: unique `(tenant_id, project_number)`.
- Status: draft, approved, in_progress, on_hold, completed, cancelled. Status "quotation" dihapus.

### rabs dan rab_items [Later]
- rabs tambah: `approved_by`, `notes`, unique `(tenant_id, rab_number, revision)`.
- rab_items tambah: `item_type` (`work` atau `material`), `sort_order`.
- Aturan: RAB berstatus approved tidak dapat diubah; revisi membuat baris baru dengan `parent_rab_id`.

### spks [Later]
- Tambah: `pic_user_id` (FK users), `terms`, unique `(tenant_id, spk_number)`.

### project_progress [Later]
- Tambah saat dikerjakan: tabel foto progress (`project_progress_media`) jika diperlukan.

---

## 7. Finance

### invoices [MVP]
- Ganti: `client_id` menjadi `customer_id`.
- Tetap: `project_id` (nullable), `invoice_number`, tanggal, dan nilai.
- Tambah: `paid_amount` (decimal, cache dari payments), `notes`, `created_by`, `deleted_at`.
- Tambah: unique `(tenant_id, invoice_number)`, index `(tenant_id, status, due_date)`.
- Status: draft, issued, partial, paid, cancelled. Status partial dan paid dihitung dari payments.

### invoice_items [MVP] — tabel baru
- `id`, `tenant_id`, `invoice_id` (FK, cascade), `description`, `quantity`, `unit`, `unit_price`, `subtotal`, `sort_order`.

### payments [MVP]
- Ganti: `proof_file` menjadi `proof_media_id` (FK media, disk private).
- Tambah: `created_by`, `deleted_at`, unique `(tenant_id, payment_number)`.
- Aturan: total payment tidak boleh melebihi total invoice.

### expense_categories [MVP]
- Tambah: unique `(tenant_id, slug)`.
- Seed default saat tenant dibuat: Upah Pekerja, Material, Bahan Bakar, Transportasi, Sewa Kendaraan, Perbaikan Mesin, Konsumsi Pekerja, Operasional, Lainnya.

### expenses [MVP]
- Ganti: `attachment` menjadi `attachment_media_id` (FK media, disk private).
- Ganti: `user_id` menjadi `created_by`.
- Tambah: `notes`, `deleted_at`, unique `(tenant_id, expense_number)`, index `(tenant_id, project_id)` dan `(tenant_id, expense_date)`.

---

## 8. Ringkasan Perubahan

- **Tabel baru:** `tenant_api_keys`, `invoice_items`, `portfolio_images`. Nanti: `gallery_items`.
- **Tabel diganti nama:** `clients` menjadi `customers`.
- **Kolom diganti nama:** `client_id` menjadi `customer_id` (quotations, business_projects, invoices), `client_number` menjadi `customer_number`, `testimonials.client_name` menjadi `customer_name`.
- **Kolom dihapus:** `quotations.project_id`.
- **Ditunda:** `module_settings`, `rabs`, `rab_items`, `spks`, `project_progress`, `testimonials`, `galleries`, `menus`, `seo_redirects`.
