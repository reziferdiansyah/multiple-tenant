# Best Practices — Central Multi-Tenant Platform

Panduan teknis yang berlaku untuk setiap fitur. Setiap fitur baru wajib memenuhi **Checklist Definition of Done** di bagian akhir dokumen ini.

Acuan: `flow.md`, `docs/architecture/analysis.md`, `docs/database/erd-revision.md`.

---

## 1. Prinsip Umum

- Kerjakan fitur sesuai urutan di `docs/roadmap/mvp-features.md`. Jangan membangun fitur [Later] sebelum dibutuhkan.
- Satu modul bisnis = satu folder di API dan Backoffice. Modul tidak boleh membaca tabel modul lain secara langsung; gunakan service atau model publik modul tersebut.
- Pilih solusi paling sederhana yang aman. Tambah abstraksi hanya ketika ada kebutuhan kedua yang nyata.
- Isolasi tenant adalah persyaratan, bukan fitur. Tidak ada endpoint tenant yang boleh dirilis tanpa test isolasi.

---

## 2. Struktur Kode

### 2.1 Laravel API (`apps/api`)

```text
app/
├── Core/                     # tenancy, auth, RBAC, numbering, audit, media
│   ├── Tenancy/
│   │   ├── TenantContext.php
│   │   ├── BelongsToTenant.php
│   │   └── Middleware/
│   └── Numbering/DocumentNumberService.php
└── Modules/
    ├── Cms/
    ├── Seo/
    ├── Customers/
    ├── Quotations/
    ├── Projects/
    └── Finance/
        ├── Models/
        ├── Http/Controllers/Backoffice/
        ├── Http/Controllers/Public/
        ├── Http/Requests/
        ├── Http/Resources/
        ├── Policies/
        ├── Actions/           # satu use case = satu class, contoh ConvertQuotationToProject
        └── Enums/
```

- Controller tipis: validasi di FormRequest, otorisasi di Policy, logika bisnis di Action.
- Tidak perlu repository pattern. Eloquent + global scope sudah cukup.

### 2.2 Next.js Backoffice (`apps/backoffice`)

```text
src/
├── app/(auth)/
├── app/(dashboard)/[module]/
├── features/<module>/        # api client, hooks, komponen, schema zod per modul
├── components/ui/
└── lib/api.ts                # fetch wrapper: cookie Sanctum + header X-Tenant-Id
```

- Tipe response dihasilkan dari OpenAPI (`openapi-typescript`), bukan ditulis ulang manual.
- Validasi form dengan zod, tetapi API tetap menjadi sumber kebenaran validasi.

### 2.3 UI Backoffice: full custom

Keputusan: Backoffice dibangun **full custom**. Tidak memakai template atau admin panel siap pakai.

- **Tidak dipakai:** Filament, Laravel Nova, Laravel starter kit (Breeze, Jetstream, React/Vue/Livewire starter kit), Backpack, AdminLTE, CoreUI, template dashboard berbayar, maupun UI kit lengkap (MUI, Ant Design, Chakra).
- **Laravel hanya sebagai API.** Tidak ada Blade view untuk Backoffice, kecuali template PDF (quotation, invoice).
- **Desain sendiri:** layout, sidebar, header, tabel, form, dan halaman dashboard dibuat di `components/ui/` dan `features/<module>/` dengan Tailwind, mengikuti design token (warna, spacing, tipografi) yang didefinisikan sendiri.
- **Library fungsional (bukan template) boleh dipakai** bila menghemat waktu tanpa menentukan tampilan:
  - Radix UI primitives (dialog, dropdown, popover) untuk aksesibilitas dan keyboard handling; tampilan tetap di-style sendiri.
  - TanStack Query (data fetching), TanStack Table (logika tabel, headless), react-hook-form + zod (form).
  - Library chart untuk grafik dashboard.
  - Rich text editor headless (contoh Tiptap) untuk artikel.

---

## 3. Multi-Tenancy

- **Resolusi tenant:**
  - Backoffice: header `X-Tenant-Id`, divalidasi terhadap `tenant_users` (status aktif) untuk user yang login. Super Admin boleh mengakses semua tenant.
  - Public API: header `X-Tenant-Key`, dicocokkan dengan `tenant_api_keys.key_hash` yang belum dicabut.
  - Request tanpa tenant valid ditolak dengan `403` (Backoffice) atau `401` (public).
- **Model tenant** wajib memakai trait `BelongsToTenant`:
  - Global scope `where tenant_id = TenantContext::id()`.
  - Mengisi `tenant_id` otomatis saat `creating`.
  - Melempar exception jika `TenantContext` kosong. Jangan diam-diam mengembalikan semua data.
- **Jangan pernah** menerima `tenant_id` dari body request. Hapus field ini dari FormRequest.
- **Validasi relasi** selalu di-scope tenant, contoh `Rule::exists('customers', 'id')->where('tenant_id', $tenantId)`.
- **Route model binding** otomatis aman karena global scope; data tenant lain menghasilkan `404`, bukan `403`.
- **Queue job dan command** harus membawa `tenant_id` secara eksplisit dan mengatur `TenantContext` di awal `handle()`.
- **`withoutGlobalScopes()`** hanya boleh dipakai di kode Super Admin dan wajib diberi komentar alasan.

---

## 4. Database

- Ikuti konvensi di `docs/database/erd-revision.md` bagian 0.
- Satu migration = satu perubahan yang jelas. Jangan mengubah migration yang sudah berjalan di production; buat migration baru.
- Setiap kolom yang dipakai di `where` atau `order by` pada list memiliki index yang diawali `tenant_id`.
- Gunakan database transaction untuk operasi yang menyentuh lebih dari satu tabel (quotation + items, invoice + items, payment + update invoice).
- Hindari N+1: gunakan `with()` di controller list, dan aktifkan `Model::preventLazyLoading()` di environment non-production.

---

## 5. API Design

- Prefix: `/api/v1/backoffice/...` untuk Backoffice dan `/api/v1/public/...` untuk website tenant. Middleware dan rate limit berbeda.
- REST naming dengan resource jamak dan kebab-case: `/business-projects`, `/expense-categories`.
- Aksi non-CRUD sebagai sub-resource: `POST /quotations/{id}/approve`, `POST /quotations/{id}/convert-to-project`.
- Response menggunakan API Resource. Resource publik terpisah dari resource Backoffice.
- Format error konsisten:

```json
{
  "message": "The given data was invalid.",
  "errors": { "customer_id": ["Customer tidak ditemukan."] }
}
```

- List menggunakan pagination (`per_page` maksimal 100), filter `filter[status]=...`, dan sort `sort=-created_at`.
- Dokumentasikan setiap endpoint di OpenAPI pada PR yang sama dengan implementasinya.

---

## 6. Authentication & Authorization

- Backoffice menggunakan Sanctum SPA cookie. `SANCTUM_STATEFUL_DOMAINS` berisi domain Backoffice; CORS `supports_credentials=true`.
- Permission menggunakan format `<module>.<action>`, contoh `invoices.view`, `invoices.create`, `invoices.update`, `invoices.delete`.
- Policy memeriksa dua hal: modul aktif pada tenant dan permission user. Keduanya juga menentukan sidebar.
- `Gate::before` memberi akses penuh hanya untuk `is_super_admin`.
- Endpoint `GET /api/v1/backoffice/me` mengembalikan user, daftar tenant, modul aktif, dan permission agar Backoffice dapat membangun sidebar tanpa logika ganda.

---

## 7. Keuangan & Dokumen

- Nilai uang dihitung di backend. Frontend boleh menampilkan preview, tetapi total yang disimpan selalu dihitung ulang oleh API.
- Gunakan `brick/money` atau perhitungan dengan `bcmath`; jangan pakai float.
- Nomor dokumen dibuat oleh `DocumentNumberService` di dalam transaction dengan `lockForUpdate()` pada baris `document_sequences`. Format: `{PREFIX}-{YYYY}-{0001}`.
- Dokumen yang sudah final (quotation approved, invoice issued, payment) tidak dapat diedit bebas. Pembatalan menggunakan status `cancelled`, bukan hapus.
- Status invoice dihitung ulang setiap kali payment dibuat atau dihapus.
- PDF dibuat dengan `barryvdh/laravel-dompdf` dari Blade view; data diambil dari record, tidak dari input frontend.

---

## 8. Media & File

- Upload melalui satu endpoint `POST /media`, lalu record lain menyimpan `media_id`.
- Validasi mime type dan ukuran (gambar maksimal 5 MB, dokumen maksimal 10 MB).
- Disk `public` untuk konten CMS. Disk `private` untuk bukti pembayaran dan kwitansi, diakses lewat signed URL berumur pendek.
- Path file: `{tenant_id}/{yyyy}/{mm}/{uuid}.{ext}`. Jangan gunakan nama file asli sebagai path.
- Gambar CMS dikonversi atau dibuatkan varian WebP saat upload jika memungkinkan.

---

## 9. Public API & SEO

- Hanya kembalikan konten `status = published` dan `published_at <= now()`.
- SEO disertakan di response detail konten (`data.seo`), dengan fallback ke `seo_settings` dilakukan di API, bukan di setiap website.
- Cache response publik per tenant (contoh `public:{tenant_id}:services`) dan hapus cache saat konten berubah.
- Setelah publish, kirim webhook revalidation ke URL di `tenant_settings` melalui queue job (dengan retry), bukan secara sinkron.
- Endpoint sitemap hanya mengembalikan URL publik, bukan noindex, dan canonical.

---

## 10. Testing

- Framework: Pest (API), Vitest + Testing Library (Backoffice) untuk logika penting saja.
- Setiap resource tenant wajib memiliki:
  - Test CRUD happy path.
  - Test otorisasi (user tanpa permission mendapat `403`).
  - Test isolasi tenant: user tenant A tidak bisa list, show, update, atau delete data tenant B, dan tidak bisa mereferensikan ID milik tenant B di relasi.
  - Test modul nonaktif mendapat `403`.
- Logika keuangan (total, pajak, diskon, sisa tagihan, penomoran paralel) memiliki unit test khusus.
- Gunakan factory yang selalu membuat data dalam tenant tertentu.

---

## 11. Audit Log

- Catat create, update, delete, dan aksi status (approve, issue, cancel) pada data bisnis dan keuangan.
- Simpan hanya field yang berubah di `old_values` dan `new_values`. Jangan mencatat password, token, atau secret.

---

## 12. Security

- Semua input divalidasi melalui FormRequest.
- Rate limit: login 5 per menit per IP, Backoffice 120 per menit per user, public API 300 per menit per API key.
- Secret hanya di `.env`; `.env` tidak pernah di-commit.
- API key tenant disimpan dalam bentuk hash SHA-256; plain key hanya ditampilkan sekali.
- Backoffice dan API mengirim `X-Robots-Tag: noindex`.
- Backup database harian dengan retensi minimal 7 hari, dan uji restore minimal sekali sebelum go-live.

---

## 13. Git & CI

- Branch: `feat/<modul>-<ringkas>`, `fix/...`, `chore/...`. Commit mengikuti Conventional Commits.
- CI dengan path filter: perubahan `apps/api/**` menjalankan Pint, Larastan, dan Pest; perubahan `apps/backoffice/**` menjalankan ESLint, typecheck, dan build.
- Tidak merge ke `main` jika CI gagal.

---

## 14. Checklist Definition of Done (per fitur)

Salin checklist ini ke deskripsi PR setiap fitur.

```markdown
### Backend
- [ ] Migration mengikuti erd-revision.md (tenant_id, index, unique, soft delete bila perlu)
- [ ] Model memakai BelongsToTenant
- [ ] FormRequest: tanpa tenant_id, relasi di-scope tenant
- [ ] Policy: cek modul aktif + permission
- [ ] Permission baru didaftarkan di seeder module registry
- [ ] API Resource (Backoffice dan Public dipisah jika ada endpoint publik)
- [ ] Transaction untuk operasi multi-tabel
- [ ] Audit log untuk aksi penting
- [ ] OpenAPI diperbarui

### Test
- [ ] CRUD happy path
- [ ] 403 tanpa permission
- [ ] 403 saat modul nonaktif
- [ ] Isolasi tenant (list, show, update, delete, referensi relasi)
- [ ] Unit test logika perhitungan (jika ada)

### Backoffice
- [ ] Menu muncul hanya jika modul aktif dan user memiliki permission
- [ ] List dengan pagination, filter, pencarian
- [ ] Form dengan validasi dan pesan error dari API
- [ ] State loading, empty, dan error
- [ ] Responsif di mobile

### Rilis
- [ ] CI hijau
- [ ] Diuji manual dengan dua tenant berbeda
```
