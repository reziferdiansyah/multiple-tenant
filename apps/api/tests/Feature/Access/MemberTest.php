<?php

use App\Models\User;

beforeEach(function () {
    $this->tenant = createTenant('Emod Bor');
    $this->owner = ownerOf($this->tenant);
});

it('lists members of the active tenant only', function () {
    $staff = addMember($this->tenant);
    addMember(createTenant('Other'));

    actingInTenant($this->owner, $this->tenant)->getJson('/api/v1/backoffice/members')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.1.user.email', $staff->email)
        ->assertJsonPath('data.1.roles.0.slug', 'staff');
});

it('adds a new account as member', function () {
    $staffRole = roleOf($this->tenant, 'staff');

    actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/members', [
        'name' => 'Sari', 'email' => 'sari@emodbor.test', 'password' => 'password', 'role_ids' => [$staffRole->id],
    ])->assertCreated()->assertJsonPath('data.user.email', 'sari@emodbor.test');

    fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => 'sari@emodbor.test', 'password' => 'password'])
        ->assertOk()
        ->assertJsonPath('data.tenants.0.id', $this->tenant->id);
});

it('adds an existing account from another tenant without a password', function () {
    $other = createTenant('Other');
    $sari = addMember($other);

    actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/members', [
        'email' => $sari->email, 'role_ids' => [roleOf($this->tenant, 'staff')->id],
    ])->assertCreated();

    $this->actingAs($sari)->getJson('/api/v1/backoffice/me')->assertJsonCount(2, 'data.tenants');
});

it('rejects duplicates and roles of another tenant', function () {
    $staff = addMember($this->tenant);
    $foreignRole = roleOf(createTenant('Other'), 'staff');

    actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/members', [
        'email' => $staff->email, 'role_ids' => [roleOf($this->tenant, 'staff')->id],
    ])->assertJsonValidationErrors(['email' => 'User ini sudah menjadi anggota tenant.']);

    actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/members', [
        'email' => 'new@example.test', 'name' => 'New', 'password' => 'password', 'role_ids' => [$foreignRole->id],
    ])->assertJsonValidationErrors('role_ids.0');
});

it('updates roles and status of a member', function () {
    $staff = addMember($this->tenant);
    $membership = membershipOf($this->tenant, $staff);
    $custom = actingInTenant($this->owner, $this->tenant)
        ->postJson('/api/v1/backoffice/roles', ['name' => 'Finance', 'permissions' => ['dashboard.view']])
        ->json('data.id');

    actingInTenant($this->owner, $this->tenant)
        ->patchJson("/api/v1/backoffice/members/{$membership->id}", ['role_ids' => [$custom], 'status' => 'inactive'])
        ->assertOk()
        ->assertJsonPath('data.status', 'inactive')
        ->assertJsonPath('data.roles.0.slug', 'finance');

    actingInTenant($staff, $this->tenant)->getJson('/api/v1/backoffice/context')->assertForbidden();
});

it('returns 404 for members of another tenant', function () {
    $other = createTenant('Other');
    $foreign = membershipOf($other, addMember($other));

    actingInTenant($this->owner, $this->tenant)->getJson("/api/v1/backoffice/members/{$foreign->id}")->assertNotFound();
    actingInTenant($this->owner, $this->tenant)->patchJson("/api/v1/backoffice/members/{$foreign->id}", ['status' => 'inactive'])->assertNotFound();
    actingInTenant($this->owner, $this->tenant)->deleteJson("/api/v1/backoffice/members/{$foreign->id}")->assertNotFound();

    expect($foreign->fresh()->status->value)->toBe('active');
});

it('forbids members without permission', function () {
    $staff = addMember($this->tenant);

    actingInTenant($staff, $this->tenant)->getJson('/api/v1/backoffice/members')->assertForbidden();
    actingInTenant($staff, $this->tenant)->postJson('/api/v1/backoffice/members', [])->assertForbidden();
});

it('prevents changing your own membership', function () {
    $membership = membershipOf($this->tenant, $this->owner);

    actingInTenant($this->owner, $this->tenant)
        ->patchJson("/api/v1/backoffice/members/{$membership->id}", ['status' => 'inactive'])
        ->assertJsonValidationErrors('member');

    actingInTenant($this->owner, $this->tenant)
        ->deleteJson("/api/v1/backoffice/members/{$membership->id}")
        ->assertJsonValidationErrors('member');
});

it('keeps at least one active owner', function () {
    $admin = User::factory()->superAdmin()->create();
    $membership = membershipOf($this->tenant, $this->owner);

    actingInTenant($admin, $this->tenant)
        ->patchJson("/api/v1/backoffice/members/{$membership->id}", ['role_ids' => [roleOf($this->tenant, 'staff')->id]])
        ->assertJsonValidationErrors(['member' => 'Tenant harus memiliki minimal satu Owner aktif.']);

    actingInTenant($admin, $this->tenant)
        ->deleteJson("/api/v1/backoffice/members/{$membership->id}")
        ->assertJsonValidationErrors('member');

    $secondOwner = addMember($this->tenant, 'owner');
    actingInTenant($secondOwner, $this->tenant)
        ->deleteJson("/api/v1/backoffice/members/{$membership->id}")
        ->assertNoContent();
});

it('allows only owners to grant or manage the owner role', function () {
    // Manager punya users.* tetapi bukan owner.
    $managerRole = actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/roles', [
        'name' => 'Manager', 'permissions' => ['users.view', 'users.create', 'users.update', 'users.delete'],
    ])->json('data.id');
    $manager = User::factory()->create();
    actingInTenant($this->owner, $this->tenant)->postJson('/api/v1/backoffice/members', [
        'email' => $manager->email, 'role_ids' => [$managerRole],
    ])->assertCreated();
    $staff = membershipOf($this->tenant, addMember($this->tenant));
    $ownerRole = roleOf($this->tenant, 'owner')->id;

    actingInTenant($manager, $this->tenant)
        ->postJson('/api/v1/backoffice/members', ['email' => 'x@example.test', 'name' => 'X', 'password' => 'password', 'role_ids' => [$ownerRole]])
        ->assertForbidden();

    actingInTenant($manager, $this->tenant)
        ->patchJson("/api/v1/backoffice/members/{$staff->id}", ['role_ids' => [$ownerRole]])
        ->assertForbidden();

    actingInTenant($manager, $this->tenant)
        ->deleteJson('/api/v1/backoffice/members/'.membershipOf($this->tenant, $this->owner)->id)
        ->assertForbidden();

    actingInTenant($manager, $this->tenant)
        ->patchJson("/api/v1/backoffice/members/{$staff->id}", ['status' => 'inactive'])
        ->assertOk();
});
