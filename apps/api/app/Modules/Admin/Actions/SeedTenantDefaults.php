<?php

namespace App\Modules\Admin\Actions;

use App\Core\Tenancy\TenantContext;
use App\Models\Account;
use App\Models\LeadSource;
use App\Models\Tenant;
use Illuminate\Support\Str;

/**
 * Data awal setiap usaha (config/defaults.php). Aman dijalankan berulang:
 * hanya menambah yang belum ada, tidak mengubah data yang sudah diubah tenant.
 */
class SeedTenantDefaults
{
    public function __construct(private readonly TenantContext $context) {}

    public function handle(Tenant $tenant): void
    {
        $this->context->run($tenant, function (): void {
            foreach (config('defaults.lead_sources') as $index => $name) {
                LeadSource::query()->firstOrCreate(['slug' => Str::slug($name)], ['name' => $name, 'sort_order' => $index + 1]);
            }

            foreach (config('defaults.accounts') as $index => $account) {
                Account::query()->firstOrCreate(['system_key' => $account['key']], [
                    'type' => $account['type'],
                    'code' => $account['code'],
                    'name' => $account['name'],
                    'sort_order' => $index + 1,
                ]);
            }
        });
    }
}
