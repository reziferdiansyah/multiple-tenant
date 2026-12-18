<?php

namespace App\Modules\Admin\Actions;

use App\Models\Tenant;
use App\Models\TenantApiKey;
use Illuminate\Support\Str;

class CreateTenantApiKey
{
    /**
     * @return array{0: TenantApiKey, 1: string} model dan plain key (hanya tersedia sekali)
     */
    public function handle(Tenant $tenant, string $name): array
    {
        $plainKey = 'cpk_'.Str::random(48);

        $apiKey = $tenant->apiKeys()->create([
            'name' => $name,
            'key_prefix' => substr($plainKey, 0, 12),
            'key_hash' => TenantApiKey::hash($plainKey),
        ]);

        return [$apiKey, $plainKey];
    }
}
