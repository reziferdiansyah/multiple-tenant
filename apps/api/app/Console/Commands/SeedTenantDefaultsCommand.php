<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Modules\Admin\Actions\SeedDefaultRoles;
use App\Modules\Admin\Actions\SeedTenantDefaults;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('tenants:seed-defaults')]
#[Description('Tambahkan role bawaan dan data awal (lead source, dll.) yang belum dimiliki setiap usaha')]
class SeedTenantDefaultsCommand extends Command
{
    public function handle(SeedDefaultRoles $roles, SeedTenantDefaults $seed): int
    {
        Tenant::query()->each(function (Tenant $tenant) use ($roles, $seed): void {
            $roles->handle($tenant);
            $seed->handle($tenant);
            $this->line("✓ {$tenant->name}");
        });

        return self::SUCCESS;
    }
}
