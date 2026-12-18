<?php

use App\Core\Access\ModuleRegistry;
use App\Models\User;

it('returns the active modules and all their permissions for an owner', function () {
    $tenant = createTenant('Emod Bor');

    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/context')
        ->assertOk()
        ->assertJsonPath('data.tenant.id', $tenant->id)
        ->assertJsonPath('data.modules.*.slug', ['dashboard', 'media', 'access'])
        ->assertJsonPath('data.roles', ['owner'])
        ->assertJsonPath('data.permissions', [
            'dashboard.view',
            'media.delete', 'media.update', 'media.upload', 'media.view',
            'roles.create', 'roles.delete', 'roles.update', 'roles.view',
            'users.create', 'users.delete', 'users.update', 'users.view',
        ]);
});

it('returns only the permissions granted by the roles of a staff member', function () {
    $tenant = createTenant();
    $staff = addMember($tenant, 'staff');

    actingInTenant($staff, $tenant)->getJson('/api/v1/backoffice/context')
        ->assertOk()
        ->assertJsonPath('data.permissions', ['dashboard.view']);
});

it('drops permissions of disabled modules', function () {
    config()->set('modules.cms', [
        'name' => 'CMS', 'sort_order' => 20, 'is_core' => false,
        'permissions' => ['cms.view' => 'Lihat CMS'],
    ]);
    app(ModuleRegistry::class)->sync();

    $enabled = createTenant('With CMS', ['cms']);
    $disabled = createTenant('Without CMS');

    actingInTenant(ownerOf($enabled), $enabled)->getJson('/api/v1/backoffice/context')
        ->assertJsonFragment(['slug' => 'cms'])
        ->assertJsonPath('data.permissions.0', 'cms.view');

    $response = actingInTenant(ownerOf($disabled), $disabled)->getJson('/api/v1/backoffice/context');
    expect($response->json('data.permissions'))->not->toContain('cms.view')
        ->and(collect($response->json('data.modules'))->pluck('slug'))->not->toContain('cms');
});

it('gives a super admin every permission of the active modules', function () {
    $tenant = createTenant();

    $permissions = actingInTenant(User::factory()->superAdmin()->create(), $tenant)
        ->getJson('/api/v1/backoffice/context')
        ->json('data.permissions');

    expect($permissions)->toContain('users.delete', 'roles.delete', 'dashboard.view');
});
