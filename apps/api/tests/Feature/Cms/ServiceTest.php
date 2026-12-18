<?php

use App\Models\Service;

it('creates a service with an automatic unique slug and seo', function () {
    $tenant = createTenant('Emod Bor', ['services']);
    $owner = ownerOf($tenant);

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/services', [
        'name' => 'Bor Sumur Dalam', 'status' => 'published',
    ])->assertCreated()->assertJsonPath('data.slug', 'bor-sumur-dalam');

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/services', [
        'name' => 'Bor Sumur Dalam', 'status' => 'draft',
        'seo' => ['meta_title' => 'Jasa Bor Sumur Dalam Bogor', 'robots' => 'index,follow'],
    ])->assertCreated()
        ->assertJsonPath('data.slug', 'bor-sumur-dalam-2')
        ->assertJsonPath('data.seo.meta_title', 'Jasa Bor Sumur Dalam Bogor')
        ->assertJsonPath('data.sort_order', 2);
});

it('rejects a duplicate manual slug within the tenant only', function () {
    $tenantA = createTenant('A', ['services']);
    $tenantB = createTenant('B', ['services']);
    inTenant($tenantA, fn () => Service::create(['name' => 'Bor', 'slug' => 'bor', 'status' => 'published']));

    actingInTenant(ownerOf($tenantA), $tenantA)
        ->postJson('/api/v1/backoffice/services', ['name' => 'Bor 2', 'slug' => 'bor', 'status' => 'draft'])
        ->assertJsonValidationErrors('slug');

    actingInTenant(ownerOf($tenantB), $tenantB)
        ->postJson('/api/v1/backoffice/services', ['name' => 'Bor', 'slug' => 'bor', 'status' => 'draft'])
        ->assertCreated();
});

it('reorders services and exposes only published ones publicly in order', function () {
    $tenant = createTenant('Emod Bor', ['services']);
    [$a, $b, $c] = inTenant($tenant, fn () => [
        Service::create(['name' => 'A', 'slug' => 'a', 'status' => 'published', 'sort_order' => 1]),
        Service::create(['name' => 'B', 'slug' => 'b', 'status' => 'draft', 'sort_order' => 2]),
        Service::create(['name' => 'C', 'slug' => 'c', 'status' => 'published', 'sort_order' => 3]),
    ]);

    actingInTenant(ownerOf($tenant), $tenant)
        ->postJson('/api/v1/backoffice/services/reorder', ['ids' => [$c->id, $b->id, $a->id]])
        ->assertOk()
        ->assertJsonPath('data.0.slug', 'c');

    asWebsite($tenant)->getJson('/api/v1/public/services')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.slug', 'c')
        ->assertJsonPath('data.1.slug', 'a');

    asWebsite($tenant)->getJson('/api/v1/public/services/b')->assertNotFound();
});

it('hides public services when the module is disabled', function () {
    $tenant = createTenant('Emod Bor');

    asWebsite($tenant)->getJson('/api/v1/public/services')->assertNotFound();
    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/services')->assertForbidden();
});

it('forbids staff without the services permission', function () {
    $tenant = createTenant('Emod Bor', ['services']);
    $staff = addMember($tenant);

    actingInTenant($staff, $tenant)->getJson('/api/v1/backoffice/services')->assertForbidden();
});
