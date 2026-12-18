<?php

beforeEach(function () {
    $this->tenant = createTenant('Emod Bor');
    $this->owner = ownerOf($this->tenant);
});

it('lists roles of the active tenant with permissions and member counts', function () {
    createTenant('Other');

    actingInTenant($this->owner, $this->tenant)->getJson('/api/v1/backoffice/roles')
        ->assertOk()
        ->assertJsonCount(count(config('roles')), 'data')
        ->assertJsonFragment(['slug' => 'owner', 'is_owner' => true, 'members_count' => 1])
        ->assertJsonFragment(['slug' => 'staff', 'permissions' => ['dashboard.view']]);
});

it('creates a role with a unique slug and permissions', function () {
    $create = fn () => actingInTenant($this->owner, $this->tenant)
        ->postJson('/api/v1/backoffice/roles', ['name' => 'CMS Editor', 'permissions' => ['dashboard.view', 'users.view']]);

    $create()->assertCreated()->assertJsonPath('data.slug', 'cms-editor')->assertJsonPath('data.permissions', ['dashboard.view', 'users.view']);
    $create()->assertCreated()->assertJsonPath('data.slug', 'cms-editor-2');
});

it('validates permission slugs', function () {
    actingInTenant($this->owner, $this->tenant)
        ->postJson('/api/v1/backoffice/roles', ['name' => 'X', 'permissions' => ['does.not.exist']])
        ->assertJsonValidationErrors('permissions.0');
});

it('updates permissions of system roles but not their names, and never the owner role', function () {
    $staff = roleOf($this->tenant, 'staff');
    $owner = roleOf($this->tenant, 'owner');

    actingInTenant($this->owner, $this->tenant)
        ->patchJson("/api/v1/backoffice/roles/{$staff->id}", ['permissions' => ['dashboard.view', 'users.view']])
        ->assertOk()
        ->assertJsonPath('data.permissions', ['dashboard.view', 'users.view']);

    actingInTenant($this->owner, $this->tenant)
        ->patchJson("/api/v1/backoffice/roles/{$staff->id}", ['name' => 'Renamed'])
        ->assertJsonValidationErrors('name');

    actingInTenant($this->owner, $this->tenant)
        ->patchJson("/api/v1/backoffice/roles/{$owner->id}", ['permissions' => []])
        ->assertJsonValidationErrors('role');
});

it('applies permission changes to members immediately', function () {
    $staff = addMember($this->tenant);
    $staffRole = roleOf($this->tenant, 'staff');

    actingInTenant($staff, $this->tenant)->getJson('/api/v1/backoffice/members')->assertForbidden();

    actingInTenant($this->owner, $this->tenant)
        ->patchJson("/api/v1/backoffice/roles/{$staffRole->id}", ['permissions' => ['users.view']]);

    actingInTenant($staff, $this->tenant)->getJson('/api/v1/backoffice/members')->assertOk();
});

it('deletes only unused custom roles', function () {
    $roleId = actingInTenant($this->owner, $this->tenant)
        ->postJson('/api/v1/backoffice/roles', ['name' => 'Temp', 'permissions' => []])->json('data.id');
    $staffRole = roleOf($this->tenant, 'staff');
    $used = actingInTenant($this->owner, $this->tenant)
        ->postJson('/api/v1/backoffice/roles', ['name' => 'Used', 'permissions' => []])->json('data.id');
    actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/members', [
        'email' => 'u@example.test', 'name' => 'U', 'password' => 'password', 'role_ids' => [$used],
    ])->assertCreated();

    actingInTenant($this->owner, $this->tenant)->deleteJson("/api/v1/backoffice/roles/{$staffRole->id}")->assertJsonValidationErrors('role');
    actingInTenant($this->owner, $this->tenant)->deleteJson("/api/v1/backoffice/roles/{$used}")->assertJsonValidationErrors('role');
    actingInTenant($this->owner, $this->tenant)->deleteJson("/api/v1/backoffice/roles/{$roleId}")->assertNoContent();
});

it('isolates roles between tenants', function () {
    $other = createTenant('Other');
    $foreign = roleOf($other, 'staff');

    actingInTenant($this->owner, $this->tenant)->patchJson("/api/v1/backoffice/roles/{$foreign->id}", ['permissions' => []])->assertNotFound();
    actingInTenant($this->owner, $this->tenant)->deleteJson("/api/v1/backoffice/roles/{$foreign->id}")->assertNotFound();

    expect($foreign->permissions()->count())->toBe(1);
});

it('lists assignable permissions grouped by active module', function () {
    actingInTenant($this->owner, $this->tenant)->getJson('/api/v1/backoffice/permissions')
        ->assertOk()
        ->assertJsonPath('data.*.slug', ['dashboard', 'media', 'access'])
        ->assertJsonPath('data.0.permissions.0.slug', 'dashboard.view');
});

it('forbids staff without role permissions', function () {
    $staff = addMember($this->tenant);

    actingInTenant($staff, $this->tenant)->getJson('/api/v1/backoffice/roles')->assertForbidden();
    actingInTenant($staff, $this->tenant)->postJson('/api/v1/backoffice/roles', ['name' => 'X', 'permissions' => []])->assertForbidden();
});
