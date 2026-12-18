<?php

/*
|--------------------------------------------------------------------------
| Role bawaan tenant
|--------------------------------------------------------------------------
|
| Dibuat otomatis saat tenant baru dibuat (is_system = true).
| - owner: selalu memiliki semua permission dari modul aktif; tidak dapat diubah.
| - role lain: permission awal di bawah, dapat diubah oleh Tenant Owner.
|
| Template role tambahan (CMS Editor, Finance Staff) ditambahkan ketika modul
| terkait sudah dibangun.
|
*/

return [
    'owner' => [
        'name' => 'Owner',
        'permissions' => ['*'],
    ],

    'sales' => [
        'name' => 'Sales',
        'permissions' => [
            'dashboard.view',
            'customers.view', 'customers.create', 'customers.update',
            'quotations.view', 'quotations.create', 'quotations.update',
            'projects.view',
        ],
    ],

    'staff' => [
        'name' => 'Staff',
        'permissions' => ['dashboard.view'],
    ],
];
