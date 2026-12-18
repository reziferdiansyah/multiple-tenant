<?php

use App\Models\TenantApiKey;
use App\Models\User;
use App\Modules\Admin\Actions\CreateTenantApiKey;

it('creates an api key, shows the plain key once and stores only its hash', function () {
    $tenant = createTenant('Emod Bor');
    $admin = User::factory()->superAdmin()->create();

    $response = $this->actingAs($admin)
        ->postJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/api-keys", ['name' => 'Website'])
        ->assertCreated()
        ->assertJsonMissingPath('data.key_hash');

    $plainKey = $response->json('meta.plain_key');
    $apiKey = TenantApiKey::findOrFail($response->json('data.id'));

    expect($plainKey)->toStartWith('cpk_')
        ->and($apiKey->key_hash)->toBe(hash('sha256', $plainKey))
        ->and($apiKey->key_prefix)->toBe(substr($plainKey, 0, 12));

    $this->actingAs($admin)->getJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/api-keys")
        ->assertOk()
        ->assertJsonMissingPath('meta.plain_key')
        ->assertJsonMissingPath('data.0.key_hash');
});

it('resolves the public tenant from a valid api key', function () {
    $tenant = createTenant('Emod Bor');
    $tenant->domains()->create(['domain' => 'emodbor.com', 'is_primary' => true]);
    [, $plainKey] = app(CreateTenantApiKey::class)->handle($tenant, 'Website');

    $this->withHeader('X-Tenant-Key', $plainKey)->getJson('/api/v1/public/tenant')
        ->assertOk()
        ->assertExactJson(['data' => ['name' => 'Emod Bor', 'slug' => $tenant->slug, 'primary_domain' => 'emodbor.com']]);

    expect(TenantApiKey::first()->last_used_at)->not->toBeNull();
});

it('rejects missing, unknown, revoked keys and suspended tenants', function () {
    $tenant = createTenant();
    $admin = User::factory()->superAdmin()->create();
    [$apiKey, $plainKey] = app(CreateTenantApiKey::class)->handle($tenant, 'Website');

    $this->getJson('/api/v1/public/tenant')->assertUnauthorized();
    $this->withHeader('X-Tenant-Key', 'cpk_unknown')->getJson('/api/v1/public/tenant')->assertUnauthorized();

    $tenant->update(['status' => 'suspended']);
    $this->withHeader('X-Tenant-Key', $plainKey)->getJson('/api/v1/public/tenant')->assertUnauthorized();
    $tenant->update(['status' => 'active']);

    $this->actingAs($admin)
        ->deleteJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/api-keys/{$apiKey->id}")
        ->assertOk()
        ->assertJsonPath('data.revoked_at', fn ($value) => $value !== null);

    $this->withHeader('X-Tenant-Key', $plainKey)->getJson('/api/v1/public/tenant')->assertUnauthorized();
});
