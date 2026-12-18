<?php

use App\Core\Tenancy\TenantContext;
use App\Enums\MembershipStatus;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\TenantUser;
use App\Models\User;
use App\Modules\Admin\Actions\CreateTenant;
use App\Modules\Admin\Actions\CreateTenantApiKey;
use Illuminate\Support\Str;
use Tests\TestCase;

pest()->extend(TestCase::class)->in('Feature');

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

/**
 * Tenant lengkap (modul inti, role bawaan, owner) melalui CreateTenant.
 *
 * @param  list<string>  $modules
 */
function createTenant(string $name = 'Tenant', array $modules = []): Tenant
{
    return app(CreateTenant::class)->handle([
        'name' => $name,
        'slug' => Str::slug($name).'-'.Str::lower(Str::random(5)),
        'modules' => $modules,
        'owner' => [
            'name' => "Owner {$name}",
            'email' => Str::lower(Str::random(8)).'@owner.test',
            'password' => 'password',
        ],
    ]);
}

function ownerOf(Tenant $tenant): User
{
    return TenantUser::query()
        ->where('tenant_id', $tenant->id)
        ->whereHas('roles', fn ($query) => $query->where('roles.slug', Role::OWNER))
        ->firstOrFail()
        ->user()
        ->firstOrFail();
}

function roleOf(Tenant $tenant, string $slug): Role
{
    return app(TenantContext::class)->run($tenant, fn () => Role::where('slug', $slug)->firstOrFail());
}

function addMember(Tenant $tenant, string $roleSlug = 'staff', ?User $user = null): User
{
    $user ??= User::factory()->create();

    $membership = TenantUser::create([
        'tenant_id' => $tenant->id,
        'user_id' => $user->id,
        'status' => MembershipStatus::Active,
        'joined_at' => now(),
    ]);
    $membership->roles()->attach(roleOf($tenant, $roleSlug)->id);

    return $user;
}

function membershipOf(Tenant $tenant, User $user): TenantUser
{
    return TenantUser::where('tenant_id', $tenant->id)->where('user_id', $user->id)->firstOrFail();
}

/**
 * Request Backoffice sebagai $user dengan tenant aktif $tenant.
 */
function actingInTenant(User $user, Tenant $tenant): TestCase
{
    return test()->actingAs($user)->withHeader('X-Tenant-Id', (string) $tenant->id);
}

/**
 * Request dari origin Backoffice (Sanctum memulai session: login/logout).
 */
function fromBackoffice(): TestCase
{
    return test()->withHeader('Referer', 'http://localhost:3000/');
}

/**
 * Request website tenant: buat API key baru lalu kirim X-Tenant-Key.
 */
function asWebsite(Tenant $tenant): TestCase
{
    [, $plainKey] = app(CreateTenantApiKey::class)->handle($tenant, 'Website');

    return test()->withHeader('X-Tenant-Key', $plainKey);
}

/**
 * Jalankan $callback di dalam tenant context (untuk menyiapkan data di test).
 */
function inTenant(Tenant $tenant, callable $callback): mixed
{
    return app(TenantContext::class)->run($tenant, $callback);
}

require_once __DIR__.'/Feature/Finance/FinanceHelpers.php';
