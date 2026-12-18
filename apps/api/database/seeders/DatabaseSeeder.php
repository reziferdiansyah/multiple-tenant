<?php

namespace Database\Seeders;

use App\Core\Access\ModuleRegistry;
use App\Models\Tenant;
use App\Models\User;
use App\Modules\Admin\Actions\CreateTenant;
use App\Modules\Admin\Actions\SeedTenantDefaults;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(ModuleRegistry $registry, CreateTenant $createTenant, SeedTenantDefaults $seedDefaults): void
    {
        $registry->sync();

        if (! app()->environment('local')) {
            return;
        }

        // Data pengembangan lokal. Password: "password".
        $admin = User::firstOrCreate(['email' => 'admin@central.test'], [
            'name' => 'Super Admin',
            'password' => 'password',
        ]);
        $admin->forceFill(['is_super_admin' => true])->save();

        if (! Tenant::where('slug', 'emod-bor')->exists()) {
            $createTenant->handle([
                'name' => 'Emod Bor',
                'slug' => 'emod-bor',
                'business_type' => 'Jasa sumur bor',
                'owner' => ['name' => 'Owner Emod Bor', 'email' => 'owner@emodbor.test', 'password' => 'password'],
            ]);
        }

        Tenant::query()->each(fn (Tenant $tenant) => $seedDefaults->handle($tenant));
    }
}
