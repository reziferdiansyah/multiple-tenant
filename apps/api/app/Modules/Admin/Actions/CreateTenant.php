<?php

namespace App\Modules\Admin\Actions;

use App\Core\Tenancy\TenantContext;
use App\Enums\MembershipStatus;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\TenantUser;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Membuat tenant lengkap: modul (inti + pilihan), role bawaan, data awal, dan Tenant Owner.
 * Owner memakai akun yang sudah ada bila email terdaftar, atau akun baru.
 */
class CreateTenant
{
    public function __construct(
        private readonly SyncTenantModules $syncModules,
        private readonly SeedDefaultRoles $seedRoles,
        private readonly SeedTenantDefaults $seedDefaults,
        private readonly TenantContext $context,
    ) {}

    /**
     * @param  array{name: string, slug: string, business_type?: string|null, timezone?: string|null, modules?: list<string>, owner: array{name?: string|null, email: string, password?: string|null}}  $data
     */
    public function handle(array $data): Tenant
    {
        return DB::transaction(function () use ($data): Tenant {
            $tenant = Tenant::create([
                'name' => $data['name'],
                'slug' => $data['slug'],
                'business_type' => $data['business_type'] ?? null,
                'timezone' => $data['timezone'] ?? 'Asia/Jakarta',
            ]);

            $this->syncModules->handle($tenant, $data['modules'] ?? []);
            $this->seedRoles->handle($tenant);
            $this->seedDefaults->handle($tenant);

            $owner = User::firstOrCreate(['email' => $data['owner']['email']], [
                'name' => $data['owner']['name'] ?? $data['owner']['email'],
                'password' => $data['owner']['password'] ?? null,
            ]);

            $membership = TenantUser::create([
                'tenant_id' => $tenant->id,
                'user_id' => $owner->id,
                'status' => MembershipStatus::Active,
                'joined_at' => now(),
            ]);

            $ownerRole = $this->context->run($tenant, fn () => Role::where('slug', Role::OWNER)->firstOrFail());
            $membership->roles()->attach($ownerRole->id);

            return $tenant;
        });
    }
}
