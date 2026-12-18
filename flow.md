# Project Planning & Development
## Centralized Multi-Tenant Business Platform

**Project Type:** Multi-Tenant Headless CMS & Business Management Platform  
**Architecture:** Modular Monolith + Multi-Tenant Architecture  
**Backend:** Laravel REST API  
**Backoffice Frontend:** Next.js + TypeScript  
**Database:** MySQL  
**API Architecture:** REST API (`/api/v1`)  
**Repository Strategy:** Monorepo untuk Central Platform  
**Infrastructure:** Contabo VPS + Nginx + Cloudflare  
**Domain Provider:** Exabytes

---

# 1. Project Overview

Membangun satu platform terpusat yang dapat digunakan oleh banyak perusahaan atau bisnis (tenant) melalui satu Backoffice.

Platform ini memiliki dua fungsi utama:

1. **Headless CMS:** Mengelola konten website company profile setiap client.
2. **Business Management:** Mengelola data client, penawaran, proyek, RAB, SPK, invoice, pembayaran, pengeluaran, dan laporan bisnis.

Setiap perusahaan memiliki data, pengguna, konfigurasi, domain, modul, dan hak akses masing-masing.

Platform dirancang agar dapat digunakan untuk berbagai jenis bisnis, seperti:

- Emod Bor — jasa sumur bor dan service alat bor.
- Jasa bubut dan machining.
- Furniture.
- Company profile bisnis lainnya.
- Jenis usaha lain yang akan dikembangkan ke depannya.

## Tujuan utama

- Satu Backoffice untuk banyak perusahaan.
- Satu backend API dan database terpusat.
- Website setiap client dapat memiliki desain, teknologi, dan repository sendiri.
- Pemilik bisnis dapat mengelola konten website tanpa bantuan developer.
- Pengelolaan operasional bisnis dilakukan dari satu sistem.
- Setiap tenant memiliki isolasi data yang ketat.
- Sistem dapat dikembangkan secara bertahap.

---

# 2. Architecture & Technology Stack

## 2.1 Arsitektur utama

Menggunakan pendekatan **Modular Monolith dengan Multi-Tenant Architecture**.

Tidak menggunakan microservices pada tahap awal agar pengembangan, deployment, dan maintenance lebih sederhana.

Komponen utama:

| Komponen | Teknologi |
|---|---|
| Backend API | Laravel |
| Backoffice Frontend | Next.js + TypeScript |
| Database | MySQL |
| Authentication | Laravel Sanctum |
| Authorization | RBAC + Laravel Policies |
| API Documentation | OpenAPI / Swagger |
| Web Server | Nginx |
| Server | Contabo VPS |
| DNS / CDN | Cloudflare |
| Domain | Exabytes |
| SSH Management | Termius |

## 2.2 Repository Strategy

Menggunakan satu repository (monorepo) untuk pengembangan Central Platform.

```text
central-platform/
├── apps/
│   ├── api/
│   │   └── Laravel REST API
│   │
│   └── backoffice/
│       └── Next.js + TypeScript
│
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── erd/
│   └── api/
│
├── .github/
│   └── workflows/
│
├── .gitignore
└── README.md
```

### Pembagian tanggung jawab pengembangan

Pengembangan Central Platform mencakup kedua sisi:

**Backend Development — Laravel**
- Database design dan migration.
- REST API development.
- Authentication dan authorization.
- Multi-tenant middleware.
- Business logic.
- Validation dan API resources.
- File/media management.
- SEO data management.
- API documentation.
- Automated testing.

**Frontend Development — Next.js**
- Backoffice dashboard.
- Authentication interface.
- Dynamic sidebar dan navigation.
- CMS management interface.
- Client management.
- Project management.
- Finance management.
- SEO management interface.
- Reports dan dashboard.
- Responsive UI untuk desktop dan mobile.

Dengan demikian, pengembangan backend dan frontend Backoffice berada dalam satu project dan satu repository, tetapi tetap menjadi aplikasi yang dapat di-build dan di-deploy secara independen.

## 2.3 Repository Website Client

Website publik setiap client memiliki repository sendiri.

Contoh:

```text
GitHub/
│
├── central-platform/
│   ├── apps/api/
│   └── apps/backoffice/
│
├── client-emodbor-website/
├── client-jasa-bubut-website/
├── client-furniture-website/
└── client-company-profile-website/
```

Website client menggunakan Next.js dan mengonsumsi REST API dari Central Platform.

Website tidak mengakses database secara langsung.

Alur komunikasi:

```text
Next.js Client Website
        |
        | HTTP Request
        v
Central Laravel REST API
        |
        v
MySQL Database
```

Contoh endpoint:

```http
GET /api/v1/company-profile
GET /api/v1/services
GET /api/v1/portfolio
GET /api/v1/articles
GET /api/v1/testimonials
GET /api/v1/seo/pages/{slug}
```

API menentukan tenant berdasarkan domain atau identitas tenant yang tervalidasi.

Setiap website hanya dapat mengambil konten publik milik tenant yang bersangkutan.

---

# 3. Multi-Tenant Architecture

## 3.1 Konsep Tenant

Setiap perusahaan yang menggunakan platform dianggap sebagai satu tenant.

Contoh:

| Tenant | Jenis Bisnis |
|---|---|
| Emod Bor | Jasa Sumur Bor |
| Client B | Jasa Bubut |
| Client C | Furniture |

Semua tenant menggunakan aplikasi Backoffice dan backend API yang sama.

Namun, setiap tenant memiliki:

- Company profile.
- Domain.
- Users.
- Roles dan permissions.
- Modules.
- CMS content.
- Clients.
- Projects.
- Transactions.
- Settings.
- SEO configuration.

## 3.2 Database Strategy

Menggunakan:

**Shared Database + Shared Schema + tenant_id**

Semua data tenant berada dalam satu database MySQL.

Setiap tabel yang menyimpan data milik tenant harus memiliki `tenant_id`, termasuk tabel-tabel anak yang relevan.

Contoh:

```text
tenants
users
tenant_users
roles
permissions
tenant_modules

clients
lead_sources
quotations
business_projects
rabs
rab_items
spks
invoices
payments
expenses

company_profiles
services
articles
portfolio_projects
seo_metadata
```

Data tenant tidak boleh saling terbaca atau dimodifikasi.

Isolasi diterapkan melalui:

- Tenant resolution middleware.
- Tenant context.
- Query scopes atau repository layer.
- Laravel Policies.
- Validasi relasi antar-tenant.
- Automated cross-tenant tests.
- Database constraints dan indexes yang sesuai.

Jangan mempercayai `tenant_id` yang dikirim bebas oleh frontend sebagai dasar authorization.

---

# 4. Authentication, Roles & Permissions

## 4.1 User Types

### Super Admin
Mengelola seluruh platform.

Hak akses:
- Mengelola tenant.
- Membuat tenant baru.
- Mengelola user tenant.
- Mengaktifkan dan menonaktifkan modul.
- Mengelola konfigurasi platform.
- Melihat informasi global sesuai kebijakan akses.

### Tenant Owner
Pemilik perusahaan.

Hak akses:
- Mengelola profil perusahaan.
- Mengelola pengguna perusahaan.
- Mengatur role dan permission.
- Mengelola CMS.
- Mengelola SEO.
- Mengelola client dan proyek.
- Mengakses laporan bisnis.
- Mengatur modul tenant.

### Staff
Pengguna yang memiliki akses sesuai permission yang diberikan.

Contoh:
- CMS Editor.
- Project Staff.
- Finance Staff.
- Sales Staff.

## 4.2 RBAC

Menggunakan Role-Based Access Control.

Tabel utama:

```text
users
tenant_users
roles
permissions
role_permissions
```

Satu user dapat menjadi anggota lebih dari satu tenant jika memang diperlukan.

Jika user memiliki beberapa tenant, user harus memilih konteks tenant aktif sebelum mengakses data tenant tersebut.

Dynamic sidebar harus mempertimbangkan dua hal:

1. Modul aktif pada tenant.
2. Permission user terhadap modul tersebut.

---

# 5. Module Management

Setiap tenant dapat memiliki modul yang berbeda.

Contoh modul:

| Module | Fungsi |
|---|---|
| Dashboard | Ringkasan bisnis |
| CMS | Company profile |
| Services | Manajemen layanan |
| Portfolio | Portfolio pekerjaan |
| Articles | Artikel dan berita |
| SEO | SEO management |
| Clients | Data client |
| Quotations | Penawaran |
| Projects | Manajemen proyek |
| RAB | Rencana Anggaran Biaya |
| SPK | Surat Perintah Kerja |
| Invoices | Invoice |
| Payments | Pembayaran |
| Expenses | Pengeluaran |
| Reports | Laporan bisnis |

Modul yang tersedia ditentukan oleh developer melalui module registry.

Tenant Owner dapat mengaktifkan atau menonaktifkan modul yang tersedia sesuai hak aksesnya.

Konfigurasi modul disimpan melalui tabel:

```text
modules
tenant_modules
module_settings
```

Tidak perlu membuat module builder yang memungkinkan tenant membuat modul sembarangan pada tahap MVP.

---

# 6. CMS Management

CMS digunakan untuk mengelola konten website setiap perusahaan.

Konten yang tersedia dapat disesuaikan dengan jenis bisnis dan modul aktif.

## 6.1 Company Profile

Data perusahaan:

- Nama perusahaan.
- Logo.
- Favicon.
- Deskripsi perusahaan.
- Alamat.
- Nomor telepon.
- WhatsApp.
- Email.
- Social media.
- Jam operasional.
- Google Maps location.
- Informasi legalitas jika diperlukan.

## 6.2 Services

Mengelola layanan perusahaan:

- Nama layanan.
- Slug.
- Deskripsi.
- Gambar.
- Harga (opsional).
- Status publikasi.
- Urutan tampilan.
- SEO metadata.

## 6.3 Portfolio

Mengelola hasil pekerjaan:

- Judul proyek.
- Slug.
- Deskripsi.
- Lokasi.
- Tanggal pekerjaan.
- Galeri foto.
- Kategori.
- Status publikasi.
- SEO metadata.

## 6.4 Articles / Blog

Mengelola artikel:

- Judul.
- Slug.
- Excerpt.
- Konten.
- Thumbnail.
- Kategori.
- Tags.
- Author.
- Published date.
- Status draft/published.
- SEO metadata.

## 6.5 Additional CMS Modules

Dapat dikembangkan sesuai kebutuhan tenant:

- Gallery.
- Testimonials.
- FAQ.
- Team.
- Clients / Partners.
- Product Catalog.
- Landing Pages.
- Navigation / Menus.

---

# 7. SEO Management

## 7.1 Tujuan SEO

Setiap tenant harus dapat mengelola SEO website mereka melalui Backoffice tanpa harus mengubah source code website.

Backoffice menyimpan SEO metadata, sedangkan website Next.js client mengambil data tersebut melalui REST API dan menerapkannya pada halaman yang sesuai.

SEO harus dikelola pada dua sisi:

1. **SEO Content Management:** metadata yang diisi melalui Backoffice.
2. **Technical SEO:** implementasi SEO pada website Next.js client.

## 7.2 SEO Global Settings

Setiap tenant memiliki pengaturan SEO global:

- Default SEO title.
- Default meta description.
- Default Open Graph image.
- Default robots directive.
- Website canonical base URL.
- Default social sharing settings.
- Organization name.
- Organization logo.
- Social media profiles.

Pengaturan global digunakan sebagai fallback jika suatu halaman belum memiliki metadata khusus.

## 7.3 Page-Level SEO

Setiap halaman atau konten dapat memiliki SEO metadata masing-masing.

Contoh field:

| Field | Keterangan |
|---|---|
| SEO Title | Judul halaman untuk mesin pencari |
| Meta Description | Deskripsi halaman |
| Canonical URL | URL utama halaman |
| Meta Robots | Index / Noindex |
| Open Graph Title | Judul saat dibagikan |
| Open Graph Description | Deskripsi saat dibagikan |
| Open Graph Image | Gambar social sharing |
| Twitter Card Type | Format preview social sharing |
| Twitter Title | Judul social sharing |
| Twitter Description | Deskripsi social sharing |
| Twitter Image | Gambar social sharing |
| Focus Keyword | Referensi editorial untuk penulis |
| Schema Type | Jenis structured data |
| Custom Schema JSON-LD | Structured data tambahan jika diperlukan |

SEO metadata diterapkan pada:

- Homepage.
- About Us.
- Services.
- Detail Service.
- Portfolio.
- Detail Portfolio.
- Articles.
- Detail Article.
- Landing Pages.
- Halaman lain yang dapat dikelola melalui CMS.

Field SEO sebaiknya memiliki validasi dan preview pada Backoffice.

Catatan: Focus keyword hanya membantu proses editorial, bukan jaminan ranking. Meta keywords tidak perlu dijadikan fitur utama karena Google tidak menggunakannya sebagai faktor ranking.

## 7.4 Technical SEO untuk Website Client

Setiap repository website client bertanggung jawab menerapkan best practice SEO.

### Metadata

Website harus menghasilkan metadata sesuai data dari API:

- HTML title.
- Meta description.
- Canonical.
- Robots directives.
- Open Graph.
- Twitter Cards.
- Favicon.

Gunakan fitur Metadata API Next.js, bukan hanya menambahkan metadata setelah halaman tampil di browser.

### Rendering

Prioritaskan:

- Server-Side Rendering (SSR) untuk konten yang dinamis.
- Static Site Generation (SSG) untuk halaman yang relatif stabil.
- Incremental Static Regeneration (ISR) bila sesuai dengan kebutuhan pembaruan konten.
- Revalidation setelah konten dipublikasikan atau diperbarui.

Konten utama dan metadata harus tersedia dalam HTML hasil render agar dapat diakses crawler mesin pencari.

### Sitemap

Setiap website client harus memiliki sitemap XML sendiri.

Contoh:

```text
https://emodbor.com/sitemap.xml
```

Sitemap hanya memuat URL publik yang layak diindeks, seperti:

- Homepage.
- Company profile.
- Services.
- Portfolio.
- Articles.

Jangan memasukkan halaman draft, private, noindex, atau URL yang tidak canonical.

### Robots.txt

Setiap website memiliki robots.txt sesuai kebutuhan.

Contoh:

```text
User-agent: *
Allow: /

Sitemap: https://emodbor.com/sitemap.xml
```

Jangan memblokir halaman publik penting secara tidak sengaja.

### Structured Data

Gunakan JSON-LD sesuai jenis bisnis dan konten.

Contoh schema yang relevan:

- Organization.
- LocalBusiness.
- Service.
- Article.
- BreadcrumbList.
- Product jika benar-benar menjual produk.

Structured data harus sesuai dengan konten yang benar-benar terlihat di halaman. Jangan membuat rating, alamat, harga, atau informasi lain yang tidak valid.

### URL dan Slug

Gunakan URL yang:

- Deskriptif.
- Singkat dan mudah dibaca.
- Konsisten.
- Menggunakan lowercase.
- Menggunakan tanda hubung sebagai pemisah kata.

Contoh:

```text
/services/jasa-sumur-bor
/portfolio/proyek-sumur-bor-jakarta
/articles/cara-merawat-sumur-bor
```

Jika slug berubah, sediakan pengelolaan redirect 301 dari URL lama ke URL baru.

### Image SEO

Setiap gambar penting harus mendukung:

- Alt text.
- Nama file deskriptif.
- Ukuran gambar yang sesuai.
- Format modern seperti WebP atau AVIF jika didukung.
- Responsive images.
- Lazy loading untuk gambar non-prioritas.
- Prioritas loading untuk gambar utama yang berada di atas fold.

Jangan mengisi alt text dengan keyword secara berlebihan.

### Performance & Core Web Vitals

Website client harus memperhatikan:

- LCP.
- INP.
- CLS.
- Optimasi gambar.
- Caching.
- Pengurangan JavaScript yang tidak diperlukan.
- Font loading.
- Responsive design.
- Mobile usability.

### Indexing

- Halaman publik yang layak diindeks menggunakan index, follow.
- Halaman draft dan halaman privat tidak boleh dipublikasikan.
- Halaman yang memang tidak perlu masuk hasil pencarian menggunakan noindex.
- Backoffice dan endpoint API tidak boleh menjadi halaman publik yang terindeks.
- Canonical harus menunjuk URL utama yang benar.
- Hindari duplicate content.

## 7.5 SEO API Structure

Contoh endpoint:

```http
GET /api/v1/seo/global
GET /api/v1/seo/pages/{slug}
GET /api/v1/sitemap
GET /api/v1/robots
```

Endpoint publik harus mengembalikan data sesuai tenant dan hanya menampilkan metadata untuk konten publik.

Contoh struktur response:

```json
{
  "title": "Jasa Sumur Bor Profesional | Emod Bor",
  "description": "Layanan jasa sumur bor dan service sumur bor...",
  "canonical_url": "https://emodbor.com/services/jasa-sumur-bor",
  "robots": "index,follow",
  "open_graph": {
    "title": "Jasa Sumur Bor Profesional",
    "description": "Layanan sumur bor untuk kebutuhan...",
    "image": "https://cdn.example.com/og-image.webp"
  },
  "twitter": {
    "card": "summary_large_image"
  },
  "schema": []
}
```

Contoh di atas merupakan ilustrasi response, bukan data final.

## 7.6 SEO Reporting & Integrations

Tahap lanjutan dapat menyediakan:

- Google Search Console integration.
- Google Analytics integration.
- Search performance dashboard.
- Organic traffic reporting.
- Indexing status.
- Search query monitoring.

Untuk MVP, cukup sediakan pengelolaan metadata, sitemap, robots, canonical, Open Graph, dan structured data dasar. Integrasi analytics dan Search Console dapat menyusul.

---

# 8. Client & Lead Management

Mengelola data calon client dan client perusahaan.

## 8.1 Client Data

- Nama client.
- Nomor telepon.
- WhatsApp.
- Email.
- Alamat.
- Nama perusahaan (opsional).
- Catatan.
- Status client.
- Lead source.

## 8.2 Lead Source Tracking

Fitur ini digunakan untuk mengetahui dari mana calon client mengetahui perusahaan.

Contoh sumber:

- Facebook.
- Instagram.
- TikTok.
- WhatsApp.
- Google Search.
- Google Maps.
- Referral.
- Walk-in.
- Other.

Penting membedakan:

**Lead Source** adalah sumber pertama client mengenal perusahaan.

**Contact Channel** adalah media yang digunakan untuk berkomunikasi.

Contoh:

Client menemukan Emod Bor melalui Facebook, kemudian menghubungi melalui WhatsApp.

Maka:
- Lead Source: Facebook.
- Contact Channel: WhatsApp.

Field yang diperlukan:

```text
lead_source_id
lead_source_detail
```

Lead source dapat dikonfigurasi oleh Tenant Owner.

Dashboard dapat menampilkan:

- Jumlah lead berdasarkan sumber.
- Persentase lead berdasarkan sumber.
- Jumlah client yang berhasil dikonversi.
- Perbandingan sumber lead yang paling produktif.

Status client:

- Lead.
- Prospect.
- Customer.
- Inactive.

MVP tidak perlu membangun marketing attribution yang kompleks.

---

# 9. Business Project Management

Mengelola pekerjaan atau proyek yang dilakukan perusahaan.

Contoh untuk Emod Bor:

- Pekerjaan sumur bor.
- Service pompa.
- Service alat bor.
- Pekerjaan instalasi.

## 9.1 Project Data

- Project number.
- Client.
- Nama proyek.
- Deskripsi.
- Lokasi.
- Tanggal mulai.
- Target selesai.
- Status.
- Contract value.
- Catatan.

## 9.2 Project Status

- Draft.
- Quotation.
- Approved.
- In Progress.
- On Hold.
- Completed.
- Cancelled.

---

# 10. Quotation Management

Mengelola penawaran kepada calon client.

Fitur:

- Membuat quotation.
- Menambahkan item pekerjaan.
- Quantity.
- Unit.
- Unit price.
- Discount.
- Tax (jika diperlukan).
- Total.
- Valid until.
- Notes.
- Status quotation.
- Export PDF.

Quotation yang disetujui dapat dikonversi menjadi project.

---

# 11. RAB Management

Rencana Anggaran Biaya untuk setiap proyek.

Fitur:

- Membuat RAB.
- Item pekerjaan.
- Material.
- Quantity.
- Unit.
- Unit price.
- Subtotal.
- Total RAB.
- Catatan.
- Approval.
- Revision history.

RAB yang sudah disetujui tidak boleh ditimpa begitu saja. Simpan revisi agar histori dan nilai sebelumnya tetap dapat dilacak.

---

# 12. SPK Management

Surat Perintah Kerja.

Fitur:

- Nomor SPK.
- Client.
- Project.
- Lingkup pekerjaan.
- Tanggal mulai.
- Target selesai.
- Penanggung jawab.
- Terms & Conditions.
- Status.
- Export PDF.

SPK dapat dibuat berdasarkan proyek yang sudah disetujui.

---

# 13. Invoice & Payment Management

## 13.1 Invoice

Mengelola tagihan kepada client.

Fitur:

- Nomor invoice.
- Client.
- Project.
- Invoice date.
- Due date.
- Item tagihan.
- Subtotal.
- Discount.
- Tax.
- Grand total.
- Status.
- PDF invoice.

Satu project dapat memiliki lebih dari satu invoice jika sistem pembayaran menggunakan termin.

## 13.2 Payment

Pembayaran harus menjadi entitas terpisah dari invoice.

Contoh:

Nilai kontrak: Rp10.000.000.

- DP: Rp3.000.000.
- Pembayaran termin: Rp4.000.000.
- Pelunasan: Rp3.000.000.

Setiap pembayaran memiliki:

- Payment number.
- Invoice reference.
- Payment date.
- Amount.
- Payment method.
- Notes.
- Bukti pembayaran.
- Receipt jika diperlukan.

Untuk MVP, satu payment dapat ditautkan ke satu invoice. Jika ke depan dibutuhkan pembayaran untuk beberapa invoice sekaligus, tambahkan payment allocation table.

DP merupakan penerimaan kas, bukan otomatis pendapatan yang sudah diakui secara akuntansi. Pengakuan pendapatan mengikuti kebijakan akuntansi bisnis.

---

# 14. Expense Management

Mengelola seluruh pengeluaran perusahaan.

Pengeluaran dapat dikaitkan dengan project atau menjadi pengeluaran operasional umum.

Field:

- Expense number.
- Project (nullable).
- Expense category.
- Description.
- Amount.
- Expense date.
- Payment method.
- Payee name.
- Attachment / receipt.
- Notes.

Contoh kategori:

- Upah Pekerja.
- Material.
- Bahan Bakar.
- Transportasi.
- Sewa Kendaraan.
- Perbaikan Mesin.
- Konsumsi Pekerja.
- Operasional.
- Lainnya.

Untuk MVP, upah pekerja dicatat sebagai expense dengan kategori Upah Pekerja.

Belum perlu membuat Employee & Payroll Management.

---

# 15. Project Profitability & Business Reports

Dashboard harus dapat memberikan gambaran kondisi bisnis.

## 15.1 Project Profitability

Contoh:

```text
Nilai Kontrak       Rp10.000.000
Total Biaya         Rp 4.200.000
--------------------------------
Estimasi Margin     Rp 5.800.000
```

Angka tersebut merupakan margin sederhana berdasarkan nilai kontrak dikurangi biaya proyek, belum memperhitungkan pajak, overhead, atau penyesuaian akuntansi.

## 15.2 Dashboard

Informasi yang dapat ditampilkan:

- Total client.
- Total leads.
- Total project.
- Project berjalan.
- Project selesai.
- Total quotation.
- Total invoice.
- Total pembayaran masuk.
- Total pengeluaran.
- Project profitability.
- Lead source performance.

## 15.3 Cash Flow

Pisahkan:

- Cash In.
- Cash Out.
- Net Cash Flow.

Pembayaran client merupakan cash in.

Pembayaran upah, material, dan biaya lainnya merupakan cash out.

Jangan menyamakan cash flow dengan laba akuntansi.

---

# 16. Document Numbering System

Setiap jenis dokumen transaksi mempunyai nomor sendiri.

Contoh:

| Document | Format |
|---|---|
| Client | CL-2026-0001 |
| Quotation | QT-2026-0001 |
| Project | PRJ-2026-0001 |
| RAB | RAB-2026-0001 |
| SPK | SPK-2026-0001 |
| Invoice | INV-2026-0001 |
| Payment | PAY-2026-0001 |
| Expense | EXP-2026-0001 |

Nomor dokumen harus:

- Unik untuk setiap tenant.
- Terpisah berdasarkan jenis dokumen.
- Terpisah berdasarkan tahun.
- Dibuat secara aman dalam database transaction.
- Tidak bentrok ketika beberapa user membuat dokumen bersamaan.

Gunakan tabel:

```text
document_sequences
```

Field:

```text
id
tenant_id
document_type
document_year
sequence_number
created_at
updated_at
```

Tambahkan unique constraint untuk:

```text
tenant_id + document_type + document_year
```

Setiap tabel dokumen juga harus memiliki unique constraint yang sesuai untuk nomor dokumennya.

---

# 17. Database Structure — Core Tables

Struktur awal database:

```text
TENANT & ACCESS
├── tenants
├── tenant_domains
├── users
├── tenant_users
├── roles
├── permissions
├── role_permissions
├── modules
├── tenant_modules
└── module_settings

TENANT SETTINGS
├── tenant_settings
├── audit_logs
└── document_sequences

CMS
├── company_profiles
├── services
├── portfolio_projects
├── articles
├── categories
├── tags
├── media
├── testimonials
├── galleries
├── menus
└── seo_metadata

CLIENT & LEADS
├── clients
└── lead_sources

BUSINESS MANAGEMENT
├── quotations
├── quotation_items
├── business_projects
├── rabs
├── rab_items
├── spks
├── project_progress
├── invoices
├── payments
├── expense_categories
└── expenses
```

Setiap tabel tenant-owned harus memiliki relasi tenant yang konsisten.

Tambahkan foreign keys, indexes, unique constraints, dan composite constraints sesuai kebutuhan untuk menjaga integritas data.

Untuk SEO, metadata dapat menggunakan pendekatan relasi polymorphic agar dapat digunakan oleh berbagai jenis konten CMS, atau tabel SEO khusus per jenis konten jika lebih sesuai dengan kebutuhan query dan maintainability.

---

# 18. Security & Best Practices

- Validasi seluruh input API.
- Gunakan Laravel Policies untuk authorization.
- Terapkan tenant isolation pada seluruh query tenant.
- Gunakan rate limiting.
- Gunakan HTTPS.
- Simpan secret dan API key melalui environment variables.
- Jangan mengekspos data sensitif ke public API.
- Batasi ukuran dan jenis file upload.
- Gunakan signed URL atau mekanisme akses media yang sesuai.
- Terapkan audit log untuk aktivitas penting.
- Backup database secara berkala.
- Gunakan database transaction untuk transaksi keuangan dan penomoran dokumen.
- Buat automated tests untuk tenant isolation dan authorization.
- Gunakan API versioning `/api/v1`.
- Gunakan OpenAPI untuk dokumentasi API.
- Jangan menggunakan database credentials pada website client.
- Pisahkan public API dan endpoint Backoffice berdasarkan authentication dan authorization.

---

# 19. Infrastructure & Deployment

Rencana deployment awal:

```text
Contabo VPS
│
├── Nginx
│
├── api.domainkamu.com
│   └── Laravel REST API
│
├── backoffice.domainkamu.com
│   └── Next.js Backoffice
│
└── MySQL
```

Website client dapat di-deploy secara independen:

```text
emodbor.com
jasa-bubut.com
furniture.com
```

Masing-masing website berkomunikasi dengan:

```text
api.domainkamu.com
```

Cloudflare digunakan untuk DNS, SSL/TLS, dan fitur keamanan/CDN sesuai konfigurasi.

Pengembangan dan deployment API serta Backoffice dapat dilakukan secara terpisah meskipun berada dalam satu repository.

Untuk CI/CD, gunakan path filters agar perubahan `apps/api` tidak harus membangun ulang Backoffice, dan sebaliknya.

---

# 20. Development Roadmap

Pengembangan dilakukan bertahap agar platform dapat segera digunakan dan tidak terlalu kompleks pada awalnya.

## Phase 1 — Foundation

- Setup monorepo.
- Setup Laravel API.
- Setup Next.js Backoffice.
- Setup MySQL.
- Setup authentication.
- Setup tenant management.
- Setup tenant resolution.
- Setup RBAC.
- Setup module management.
- Setup audit log dasar.
- Setup API documentation.

## Phase 2 — CMS Core

- Company profile.
- Services.
- Portfolio.
- Articles.
- Media management.
- Testimonials.
- CMS dashboard.
- Tenant settings.

## Phase 3 — SEO Management

- Global SEO settings.
- Page-level SEO.
- Meta title dan description.
- Canonical URL.
- Robots directives.
- Open Graph.
- Twitter Cards.
- Structured data.
- Sitemap.
- Robots.txt.
- Redirect management.
- SEO preview pada Backoffice.

## Phase 4 — Client & Business Management

- Client management.
- Lead source management.
- Quotation.
- Project management.
- RAB.
- SPK.
- Project progress.

## Phase 5 — Finance Management

- Invoice.
- Payment.
- Expense.
- Document numbering.
- Project profitability.
- Cash flow.
- Finance dashboard.

## Phase 6 — Client Website Integration

- Setup website Emod Bor.
- Integrasi REST API.
- Dynamic CMS content.
- SEO metadata integration.
- Sitemap dan robots.
- Structured data.
- Performance optimization.
- Deployment domain client.

## Phase 7 — Production & Improvement

- Security review.
- Tenant isolation testing.
- Performance testing.
- Database backup.
- Monitoring.
- Error logging.
- CI/CD.
- User acceptance testing.
- Production deployment.

## Future Development

Setelah platform stabil dan digunakan oleh beberapa tenant, fitur berikut dapat dikembangkan:

- Employee Management.
- Payroll.
- Inventory.
- Purchasing.
- Accounting.
- Advanced CRM.
- Marketing integrations.
- Google Search Console.
- Google Analytics.
- Advanced reporting.
- Multi-branch management.

---

# 21. MVP Scope

Fokus utama MVP adalah membuat platform yang benar-benar dapat digunakan untuk mengelola perusahaan dan website client.

Prioritas MVP:

1. Multi-tenant foundation.
2. Authentication dan RBAC.
3. Tenant module management.
4. CMS management.
5. SEO management.
6. Client management.
7. Lead source tracking.
8. Quotation.
9. Project management.
10. RAB.
11. SPK.
12. Invoice.
13. Payment.
14. Expense.
15. Dashboard dan laporan sederhana.
16. Integrasi website client melalui REST API.

Tidak perlu membangun seluruh fitur lanjutan sekaligus.

Employee & Payroll, inventory, dan accounting lengkap ditunda sampai kebutuhan operasional benar-benar muncul.

---

# 22. Initial Pilot — Emod Bor

Emod Bor menjadi tenant pertama untuk menguji Central Platform.

**Business:** Jasa Sumur Bor dan Service Alat Bor.

**Domain:** emodbor.com

Tahap implementasi:

1. Membuat tenant Emod Bor.
2. Mengisi company profile.
3. Mengatur layanan.
4. Mengisi portfolio pekerjaan.
5. Mengelola galeri.
6. Mengatur SEO setiap halaman.
7. Menghubungkan website Next.js Emod Bor ke REST API.
8. Menguji pengelolaan client.
9. Menguji quotation dan project.
10. Menguji RAB, SPK, invoice, payment, dan expense.

Setelah Emod Bor berjalan dengan baik, platform dapat digunakan untuk client berikutnya tanpa harus membuat Backoffice atau backend baru.

---

# 23. Final Architecture Principle

Prinsip utama pengembangan:

- Satu Central Platform.
- Satu repository untuk Laravel API dan Next.js Backoffice.
- Satu database terpusat dengan tenant isolation.
- Satu Backoffice untuk banyak perusahaan.
- Website setiap client memiliki repository sendiri.
- Website client mengonsumsi REST API.
- Konten dan SEO dikelola dari Backoffice.
- Setiap tenant memiliki domain, konfigurasi, dan data masing-masing.
- Modul dapat diaktifkan sesuai kebutuhan tenant.
- Pengembangan dilakukan bertahap menggunakan Modular Monolith.
- Backend dan frontend Backoffice dikembangkan dan dikelola oleh satu developer/project owner, dengan deployment independen.

**Target akhir:** membangun platform terpusat yang dapat digunakan untuk mengelola website dan operasional berbagai perusahaan tanpa perlu membangun sistem Backoffice baru untuk setiap client.