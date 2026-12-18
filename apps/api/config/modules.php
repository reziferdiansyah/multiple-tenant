<?php

/*
|--------------------------------------------------------------------------
| Module registry
|--------------------------------------------------------------------------
|
| Daftar modul dan permission yang tersedia di platform. Dikelola developer,
| disinkronkan ke database dengan `php artisan modules:sync` (juga dijalankan
| oleh DatabaseSeeder).
|
| - is_core: selalu aktif untuk setiap tenant dan tidak dapat dinonaktifkan.
| - permissions: slug => nama. Format slug `<resource>.<action>`.
|
| Tambahkan modul baru di sini ketika modulnya mulai dibangun (M2 dst).
|
*/

return [
    'dashboard' => [
        'name' => 'Beranda',
        'description' => 'Halaman awal berisi ringkasan usaha.',
        'icon' => 'dashboard',
        'sort_order' => 10,
        'is_core' => true,
        'permissions' => [
            'dashboard.view' => 'Buka beranda',
        ],
    ],

    'media' => [
        'name' => 'Media',
        'description' => 'Pustaka gambar dan file usaha.',
        'icon' => 'image',
        'sort_order' => 20,
        'is_core' => true,
        'permissions' => [
            'media.view' => 'Lihat media',
            'media.upload' => 'Unggah media',
            'media.update' => 'Ubah keterangan media',
            'media.delete' => 'Hapus media',
        ],
    ],

    'company_profile' => [
        'name' => 'Profil Perusahaan',
        'description' => 'Identitas, kontak, jam buka, dan lokasi usaha untuk website.',
        'icon' => 'building',
        'sort_order' => 100,
        'is_core' => false,
        'permissions' => [
            'company_profile.view' => 'Lihat profil perusahaan',
            'company_profile.update' => 'Ubah profil perusahaan',
        ],
    ],

    'services' => [
        'name' => 'Layanan',
        'description' => 'Daftar layanan yang tampil di website.',
        'icon' => 'briefcase',
        'sort_order' => 110,
        'is_core' => false,
        'permissions' => [
            'services.view' => 'Lihat layanan',
            'services.create' => 'Tambah layanan',
            'services.update' => 'Ubah layanan',
            'services.delete' => 'Hapus layanan',
        ],
    ],

    'portfolio' => [
        'name' => 'Portofolio',
        'description' => 'Hasil kerja beserta galeri foto dan kategori.',
        'icon' => 'grid',
        'sort_order' => 120,
        'is_core' => false,
        'permissions' => [
            'portfolio.view' => 'Lihat portofolio',
            'portfolio.create' => 'Tambah portofolio',
            'portfolio.update' => 'Ubah portofolio dan kategori',
            'portfolio.delete' => 'Hapus portofolio',
        ],
    ],

    'articles' => [
        'name' => 'Artikel',
        'description' => 'Blog dan berita usaha dengan kategori, tag, dan jadwal tayang.',
        'icon' => 'file',
        'sort_order' => 130,
        'is_core' => false,
        'permissions' => [
            'articles.view' => 'Lihat artikel',
            'articles.create' => 'Tulis artikel',
            'articles.update' => 'Ubah artikel, kategori, dan tag',
            'articles.publish' => 'Tayangkan artikel',
            'articles.delete' => 'Hapus artikel',
        ],
    ],

    'seo' => [
        'name' => 'SEO',
        'description' => 'Judul, deskripsi, dan tampilan website di Google dan media sosial.',
        'icon' => 'search',
        'sort_order' => 190,
        'is_core' => false,
        'permissions' => [
            'seo.view' => 'Lihat pengaturan SEO',
            'seo.update' => 'Ubah pengaturan SEO',
        ],
    ],

    'customers' => [
        'name' => 'Customer',
        'description' => 'Data calon customer dan customer, termasuk sumber lead.',
        'icon' => 'contact',
        'sort_order' => 300,
        'is_core' => false,
        'permissions' => [
            'customers.view' => 'Lihat customer',
            'customers.create' => 'Tambah customer',
            'customers.update' => 'Ubah customer',
            'customers.delete' => 'Hapus customer',
            'lead_sources.manage' => 'Kelola sumber lead',
        ],
    ],

    'quotations' => [
        'name' => 'Penawaran',
        'description' => 'Penawaran harga (quotation) dengan item pekerjaan dan PDF.',
        'icon' => 'receipt',
        'sort_order' => 310,
        'is_core' => false,
        'permissions' => [
            'quotations.view' => 'Lihat penawaran',
            'quotations.create' => 'Buat penawaran',
            'quotations.update' => 'Ubah draf penawaran',
            'quotations.approve' => 'Tandai penawaran disetujui atau ditolak',
            'quotations.delete' => 'Hapus draf penawaran',
        ],
    ],

    'projects' => [
        'name' => 'Proyek',
        'description' => 'Proyek pekerjaan, bisa dibuat dari penawaran yang disetujui.',
        'icon' => 'hammer',
        'sort_order' => 320,
        'is_core' => false,
        'permissions' => [
            'projects.view' => 'Lihat proyek',
            'projects.create' => 'Buat proyek',
            'projects.update' => 'Ubah proyek',
            'projects.delete' => 'Hapus proyek',
        ],
    ],

    'finance' => [
        'name' => 'Keuangan',
        'description' => 'Invoice, pembayaran, pengeluaran, daftar akun, dan laporan kas.',
        'icon' => 'wallet',
        'sort_order' => 400,
        'is_core' => false,
        'permissions' => [
            'invoices.view' => 'Lihat invoice',
            'invoices.create' => 'Buat invoice',
            'invoices.update' => 'Ubah draf invoice',
            'invoices.issue' => 'Terbitkan dan batalkan invoice',
            'invoices.delete' => 'Hapus draf invoice',
            'payments.view' => 'Lihat pembayaran',
            'payments.create' => 'Catat pembayaran',
            'payments.delete' => 'Hapus pembayaran',
            'expenses.view' => 'Lihat pengeluaran',
            'expenses.create' => 'Catat pengeluaran',
            'expenses.update' => 'Ubah pengeluaran',
            'expenses.delete' => 'Hapus pengeluaran',
            'accounts.manage' => 'Kelola daftar akun',
            'reports.view' => 'Lihat laporan keuangan di Beranda',
        ],
    ],

    'access' => [
        'name' => 'Tim & Hak Akses',
        'description' => 'Atur anggota tim dan menu yang boleh mereka buka.',
        'icon' => 'users',
        'sort_order' => 900,
        'is_core' => true,
        'permissions' => [
            'users.view' => 'Lihat anggota',
            'users.create' => 'Tambah anggota',
            'users.update' => 'Ubah anggota',
            'users.delete' => 'Keluarkan anggota',
            'roles.view' => 'Lihat peran',
            'roles.create' => 'Buat peran',
            'roles.update' => 'Ubah peran',
            'roles.delete' => 'Hapus peran',
        ],
    ],
];
