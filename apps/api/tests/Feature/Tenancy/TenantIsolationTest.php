<?php

use App\Core\Tenancy\MissingTenantContextException;
use App\Core\Tenancy\TenantContext;
use App\Models\Role;
use App\Models\User;

it('refuses to query tenant-owned models without a tenant context', function () {
    createTenant();

    Role::query()->get();
})->throws(MissingTenantContextException::class);

it('scopes tenant-owned models to the active tenant and fills tenant_id', function () {
    $a = createTenant('A');
    $b = createTenant('B');
    $context = app(TenantContext::class);

    $context->run($a, fn () => Role::create(['name' => 'Only A', 'slug' => 'only-a']));

    expect($context->run($a, fn () => Role::where('slug', 'only-a')->first()?->tenant_id))->toBe($a->id)
        ->and($context->run($b, fn () => Role::where('slug', 'only-a')->exists()))->toBeFalse();
});

it('requires the X-Tenant-Id header on tenant routes', function () {
    $tenant = createTenant();

    $this->actingAs(ownerOf($tenant))->getJson('/api/v1/backoffice/context')
        ->assertForbidden()
        ->assertJsonPath('message', 'Header X-Tenant-Id wajib diisi.');
});

it('rejects a tenant the user is not a member of', function () {
    $a = createTenant('A');
    $b = createTenant('B');

    actingInTenant(ownerOf($a), $b)->getJson('/api/v1/backoffice/context')->assertForbidden();
});

it('rejects an unknown tenant id', function () {
    $tenant = createTenant();

    $this->actingAs(ownerOf($tenant))->withHeader('X-Tenant-Id', '999999')
        ->getJson('/api/v1/backoffice/context')
        ->assertForbidden();
});

it('rejects an inactive membership', function () {
    $tenant = createTenant();
    $user = addMember($tenant);
    membershipOf($tenant, $user)->update(['status' => 'inactive']);

    actingInTenant($user, $tenant)->getJson('/api/v1/backoffice/context')->assertForbidden();
});

it('rejects members of a suspended tenant but allows a super admin', function () {
    $tenant = createTenant();
    $tenant->update(['status' => 'suspended']);

    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/context')
        ->assertForbidden()
        ->assertJsonPath('message', 'Tenant sedang dinonaktifkan.');

    actingInTenant(User::factory()->superAdmin()->create(), $tenant)
        ->getJson('/api/v1/backoffice/context')
        ->assertOk();
});

it('resolves route-bound tenant models inside the active tenant only', function () {
    $a = createTenant('A');
    $b = createTenant('B');
    $roleOfB = roleOf($b, 'staff');

    actingInTenant(ownerOf($a), $a)->getJson("/api/v1/backoffice/roles/{$roleOfB->id}")->assertNotFound();
    actingInTenant(ownerOf($b), $b)->getJson("/api/v1/backoffice/roles/{$roleOfB->id}")->assertOk();
});
