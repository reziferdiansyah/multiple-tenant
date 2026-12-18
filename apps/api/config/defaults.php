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
];
