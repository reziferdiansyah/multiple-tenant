# Central Platform

Platform multi-tenant terpusat: Headless CMS + Business Management untuk banyak perusahaan (tenant) melalui satu Backoffice.

- Spesifikasi: [`flow.md`](flow.md), ERD awal: [`erd.png`](erd.png)
- Analisis & glosarium: [`docs/architecture/analysis.md`](docs/architecture/analysis.md)
- Best practices & Definition of Done: [`docs/architecture/best-practices.md`](docs/architecture/best-practices.md)
- Revisi skema: [`docs/database/erd-revision.md`](docs/database/erd-revision.md)
- Roadmap fitur MVP: [`docs/roadmap/mvp-features.md`](docs/roadmap/mvp-features.md)

## Struktur

```text
.
├── apps/
│   ├── api/          Laravel 13 REST API (/api/v1) — Sanctum, Pest, Larastan, Pint
│   └── backoffice/   Next.js 16 + TypeScript + Tailwind
├── docs/
└── .github/workflows/   CI per app (path filter)
```

## Prasyarat

- PHP 8.4 (ekstensi: bcmath, intl, mbstring, pdo_mysql, zip, gd) dan Composer 2
- Node.js 22 dan npm
- MySQL 8.x dan Redis (lokal via Homebrew atau sejenisnya)

## Menjalankan lokal

### 1. Database

```sql
CREATE DATABASE central_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. API (`apps/api`)

```bash
cd apps/api
composer install
cp .env.example .env        # isi DB_USERNAME / DB_PASSWORD
php artisan key:generate
php artisan migrate
php artisan serve           # http://localhost:8000
```

Cek: `curl http://localhost:8000/api/v1/health` mengembalikan `{"status":"ok","version":"v1"}`.

### 3. Backoffice (`apps/backoffice`)

```bash
cd apps/backoffice
npm install
cp .env.example .env.local
npm run dev                 # http://localhost:3000
```

Halaman utama menampilkan status koneksi ke API.

## Perintah pengecekan

| App | Perintah |
|---|---|
| API | `composer lint`, `composer analyse`, `./vendor/bin/pest` |
| Backoffice | `npm run lint`, `npm run typecheck`, `npm run build` |

CI menjalankan perintah yang sama. Perubahan di `apps/api/**` hanya menjalankan workflow API, dan perubahan di `apps/backoffice/**` hanya menjalankan workflow Backoffice.

## Konvensi

- Branch: `feat/<modul>-<ringkas>`, `fix/...`, `chore/...`
- Commit: Conventional Commits
- Setiap PR fitur menyalin checklist Definition of Done dari `docs/architecture/best-practices.md`.
