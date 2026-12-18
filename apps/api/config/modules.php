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
