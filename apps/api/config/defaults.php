<?php

/*
|--------------------------------------------------------------------------
| Data awal usaha
|--------------------------------------------------------------------------
|
| Diisi otomatis saat usaha dibuat (SeedTenantDefaults) dan untuk usaha lama
| lewat `php artisan tenants:seed-defaults`. Tenant boleh mengubah atau menambah.
|
*/

return [
    'lead_sources' => [
        'Facebook', 'Instagram', 'TikTok', 'WhatsApp', 'Google Search', 'Google Maps', 'Referral', 'Walk-in', 'Lainnya',
    ],

    /*
     * Daftar akun (COA) sederhana. `key` dipakai agar seed tidak menggandakan akun
     * yang sudah diganti nama oleh tenant. Tipe: cash (kas & bank), income, expense.
     */
    'accounts' => [
        ['key' => 'cash', 'type' => 'cash', 'code' => '1-101', 'name' => 'Kas Tunai'],
        ['key' => 'bank', 'type' => 'cash', 'code' => '1-102', 'name' => 'Rekening Bank'],
        ['key' => 'service_income', 'type' => 'income', 'code' => '4-101', 'name' => 'Pendapatan Jasa'],
        ['key' => 'sales_income', 'type' => 'income', 'code' => '4-102', 'name' => 'Penjualan Barang'],
        ['key' => 'other_income', 'type' => 'income', 'code' => '4-901', 'name' => 'Pendapatan Lain-lain'],
        ['key' => 'labor', 'type' => 'expense', 'code' => '5-101', 'name' => 'Upah Pekerja'],
        ['key' => 'material', 'type' => 'expense', 'code' => '5-102', 'name' => 'Material'],
        ['key' => 'fuel', 'type' => 'expense', 'code' => '5-103', 'name' => 'Bensin & Solar'],
        ['key' => 'transport', 'type' => 'expense', 'code' => '5-104', 'name' => 'Transportasi'],
        ['key' => 'rent', 'type' => 'expense', 'code' => '5-105', 'name' => 'Sewa Kendaraan & Alat'],
        ['key' => 'repair', 'type' => 'expense', 'code' => '5-106', 'name' => 'Perbaikan Mesin'],
        ['key' => 'meals', 'type' => 'expense', 'code' => '5-107', 'name' => 'Konsumsi Pekerja'],
        ['key' => 'utilities', 'type' => 'expense', 'code' => '5-108', 'name' => 'Listrik, Air & Internet'],
        ['key' => 'office', 'type' => 'expense', 'code' => '5-109', 'name' => 'Operasional Kantor'],
        ['key' => 'other_expense', 'type' => 'expense', 'code' => '5-901', 'name' => 'Biaya Lain-lain'],
    ],
];
