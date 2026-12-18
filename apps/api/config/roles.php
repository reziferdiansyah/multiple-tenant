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
| Template role tambahan (misalnya CMS Editor) ditambahkan ketika dibutuhkan.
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

    'finance' => [
        'name' => 'Keuangan',
        'permissions' => [
            'dashboard.view',
            'customers.view', 'quotations.view', 'projects.view',
            'invoices.view', 'invoices.create', 'invoices.update', 'invoices.issue',
            'payments.view', 'payments.create',
            'expenses.view', 'expenses.create', 'expenses.update',
            'reports.view',
        ],
    ],

    'staff' => [
        'name' => 'Staff',
        'permissions' => ['dashboard.view'],
    ],
];
