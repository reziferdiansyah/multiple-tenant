<?php

use App\Models\User;

it('logs in with valid credentials and returns the accessible tenants', function () {
    $tenant = createTenant('Emod Bor');
    $owner = ownerOf($tenant);

    fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => $owner->email, 'password' => 'password'])
        ->assertOk()
        ->assertJsonPath('data.user.email', $owner->email)
        ->assertJsonPath('data.user.is_super_admin', false)
        ->assertJsonPath('data.tenants.0.id', $tenant->id)
        ->assertJsonPath('data.tenants.0.roles', ['Owner']);

    $this->assertAuthenticatedAs($owner);
    expect($owner->fresh()->last_login_at)->not->toBeNull();
});

it('rejects invalid credentials', function () {
    $user = User::factory()->create();

    fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email' => 'Email atau password salah.']);

    $this->assertGuest();
});

it('rejects inactive users at login', function () {
    $user = User::factory()->inactive()->create();

    fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => $user->email, 'password' => 'password'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email' => 'Akun Anda dinonaktifkan.']);

    $this->assertGuest();
});

it('throttles repeated login attempts', function () {
    $user = User::factory()->create();

    foreach (range(1, 5) as $_) {
        fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertTooManyRequests();
});

it('blocks an authenticated user who has been deactivated', function () {
    $user = User::factory()->inactive()->create();

    $this->actingAs($user)->getJson('/api/v1/backoffice/me')->assertForbidden();
});

it('requires authentication for me', function () {
    $this->getJson('/api/v1/backoffice/me')->assertUnauthorized();
});

it('logs out', function () {
    $user = User::factory()->create();

    fromBackoffice()->actingAs($user)->postJson('/api/v1/backoffice/auth/logout')->assertNoContent();

    $this->assertGuest('web');
});

it('lists only active memberships of active tenants', function () {
    $user = User::factory()->create();
    $active = createTenant('Active');
    $suspended = createTenant('Suspended');
    $inactiveMembership = createTenant('Inactive Membership');

    addMember($active, 'staff', $user);
    addMember($suspended, 'staff', $user);
    addMember($inactiveMembership, 'staff', $user);
    $suspended->update(['status' => 'suspended']);
    membershipOf($inactiveMembership, $user)->update(['status' => 'inactive']);

    $this->actingAs($user)->getJson('/api/v1/backoffice/me')
        ->assertOk()
        ->assertJsonCount(1, 'data.tenants')
        ->assertJsonPath('data.tenants.0.id', $active->id);
});

it('lists all tenants for a super admin', function () {
    createTenant('A');
    createTenant('B');
    $admin = User::factory()->superAdmin()->create();

    $this->actingAs($admin)->getJson('/api/v1/backoffice/me')
        ->assertOk()
        ->assertJsonPath('data.user.is_super_admin', true)
        ->assertJsonCount(2, 'data.tenants');
});

it('returns 401 json for guests even without an Accept header', function () {
    $this->get('/api/v1/backoffice/me')
        ->assertUnauthorized()
        ->assertJsonPath('message', 'Unauthenticated.');
});
