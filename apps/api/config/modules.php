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
