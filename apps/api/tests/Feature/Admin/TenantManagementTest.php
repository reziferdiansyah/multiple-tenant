<?php

use App\Core\Access\ModuleRegistry;
use App\Models\AuditLog;
use App\Models\Tenant;
use App\Models\TenantModule;
use App\Models\User;

beforeEach(function () {
    $this->admin = User::factory()->superAdmin()->create();
});

it('forbids non super admins', function () {
    $tenant = createTenant();

    $this->actingAs(ownerOf($tenant))->getJson('/api/v1/backoffice/admin/tenants')->assertForbidden();
});

it('creates a tenant with core modules, default roles and a new owner account', function () {
    $this->actingAs($this->admin)->postJson('/api/v1/backoffice/admin/tenants', [
        'name' => 'Emod Bor',
        'slug' => 'emod-bor',
        'business_type' => 'Jasa sumur bor',
        'owner' => ['name' => 'Budi', 'email' => 'budi@emodbor.test', 'password' => 'secret-123'],
    ])->assertCreated()->assertJsonPath('data.slug', 'emod-bor')->assertJsonPath('data.members_count', 1);

    $tenant = Tenant::where('slug', 'emod-bor')->firstOrFail();
    $owner = User::where('email', 'budi@emodbor.test')->firstOrFail();

    expect(ownerOf($tenant)->id)->toBe($owner->id)
        ->and(roleOf($tenant, 'staff')->is_system)->toBeTrue()
        ->and(TenantModule::where('tenant_id', $tenant->id)->where('is_enabled', true)->count())->toBe(3)
        ->and(AuditLog::where('tenant_id', $tenant->id)->where('action', 'created')->exists())->toBeTrue();

    fromBackoffice()->postJson('/api/v1/backoffice/auth/login', ['email' => 'budi@emodbor.test', 'password' => 'secret-123'])->assertOk();
});

it('reuses an existing account as owner without requiring a password', function () {
    $existing = User::factory()->create(['email' => 'sari@example.test']);

    $this->actingAs($this->admin)->postJson('/api/v1/backoffice/admin/tenants', [
        'name' => 'Jasa Bubut',
        'slug' => 'jasa-bubut',
        'owner' => ['email' => 'sari@example.test'],
    ])->assertCreated();

    expect(ownerOf(Tenant::where('slug', 'jasa-bubut')->firstOrFail())->id)->toBe($existing->id);
});

it('validates tenant input', function () {
    createTenant('Taken')->update(['slug' => 'taken']);

    $this->actingAs($this->admin)->postJson('/api/v1/backoffice/admin/tenants', [
        'name' => '',
        'slug' => 'taken',
        'owner' => ['email' => 'new@example.test'],
    ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'slug', 'owner.name', 'owner.password']);

    $this->actingAs($this->admin)->postJson('/api/v1/backoffice/admin/tenants', [
        'name' => 'X', 'slug' => 'Bad Slug', 'owner' => ['email' => 'a@b.test', 'name' => 'A', 'password' => 'password'],
    ])->assertJsonValidationErrors(['slug' => 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.']);
});

it('lists, searches, shows and updates tenants', function () {
    $emod = createTenant('Emod Bor');
    createTenant('Furniture');

    $this->actingAs($this->admin)->getJson('/api/v1/backoffice/admin/tenants?search=emod')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $emod->id);

    $this->actingAs($this->admin)->getJson("/api/v1/backoffice/admin/tenants/{$emod->id}")
        ->assertOk()->assertJsonPath('data.name', 'Emod Bor');

    $this->actingAs($this->admin)->patchJson("/api/v1/backoffice/admin/tenants/{$emod->id}", ['status' => 'suspended'])
        ->assertOk()->assertJsonPath('data.status', 'suspended');

    expect(AuditLog::where('action', 'updated')->where('subject_id', $emod->id)->first()?->new_values)
        ->toBe(['status' => 'suspended']);
});

it('manages domains with a single primary domain', function () {
    $tenant = createTenant();
    $base = "/api/v1/backoffice/admin/tenants/{$tenant->id}/domains";

    $first = $this->actingAs($this->admin)->postJson($base, ['domain' => 'emodbor.com'])
        ->assertCreated()->assertJsonPath('data.is_primary', true)->json('data.id');
    $second = $this->actingAs($this->admin)->postJson($base, ['domain' => 'www.emodbor.com'])
        ->assertCreated()->assertJsonPath('data.is_primary', false)->json('data.id');

    $this->actingAs($this->admin)->postJson("{$base}/{$second}/primary")->assertOk();

    $this->actingAs($this->admin)->getJson($base)
        ->assertJsonPath('data.0.id', $second)
        ->assertJsonPath('data.0.is_primary', true)
        ->assertJsonPath('data.1.is_primary', false);

    $this->actingAs($this->admin)->postJson($base, ['domain' => 'https://bad'])->assertJsonValidationErrors('domain');
    $this->actingAs($this->admin)->postJson($base, ['domain' => 'emodbor.com'])->assertJsonValidationErrors('domain');

    $this->actingAs($this->admin)->deleteJson("{$base}/{$first}")->assertNoContent();
});

it('does not resolve a domain of another tenant', function () {
    $a = createTenant('A');
    $b = createTenant('B');
    $domainOfB = $b->domains()->create(['domain' => 'b.test', 'is_primary' => true]);

    $this->actingAs($this->admin)
        ->deleteJson("/api/v1/backoffice/admin/tenants/{$a->id}/domains/{$domainOfB->id}")
        ->assertNotFound();
});

it('enables modules but always keeps core modules on', function () {
    config()->set('modules.cms', ['name' => 'CMS', 'is_core' => false, 'permissions' => ['cms.view' => 'Lihat CMS']]);
    app(ModuleRegistry::class)->sync();
    $tenant = createTenant();
    $url = "/api/v1/backoffice/admin/tenants/{$tenant->id}/modules";
    $logsBefore = AuditLog::where('action', 'modules.synced')->count();

    $this->actingAs($this->admin)->putJson($url, ['modules' => ['cms']])
        ->assertOk()
        ->assertJsonFragment(['slug' => 'cms', 'is_enabled' => true]);

    $this->actingAs($this->admin)->putJson($url, ['modules' => []])
        ->assertOk()
        ->assertJsonFragment(['slug' => 'cms', 'is_enabled' => false])
        ->assertJsonFragment(['slug' => 'dashboard', 'is_enabled' => true]);

    expect(AuditLog::where('action', 'modules.synced')->count() - $logsBefore)->toBe(2);
});
