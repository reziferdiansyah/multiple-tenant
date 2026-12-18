<?php

use App\Core\Website\WebsiteSync;
use App\Jobs\RevalidateTenantWebsite;
use App\Models\Service;
use App\Models\TenantSetting;
use App\Models\User;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;

function connectWebsite($tenant): string
{
    $admin = User::factory()->superAdmin()->create();
    test()->actingAs($admin)->putJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/website", ['url' => 'https://emodbor.test/api/revalidate'])->assertOk();

    return test()->actingAs($admin)->postJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/website/secret")
        ->assertOk()->assertJsonPath('data.has_secret', true)->json('meta.plain_secret');
}

it('stores the secret encrypted and shows it only once', function () {
    $tenant = createTenant('Emod Bor');
    $secret = connectWebsite($tenant);

    $stored = TenantSetting::where('tenant_id', $tenant->id)->firstOrFail()->setting_value;
    expect($secret)->toStartWith('whsec_')
        ->and($stored['secret'])->not->toContain($secret);

    $this->actingAs(User::factory()->superAdmin()->create())
        ->getJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/website")
        ->assertOk()->assertJsonMissingPath('meta.plain_secret')->assertJsonPath('data.url', 'https://emodbor.test/api/revalidate');
});

it('sends a signed revalidate request', function () {
    Http::fake(['emodbor.test/*' => Http::response(['revalidated' => true])]);
    $tenant = createTenant('Emod Bor');
    $secret = connectWebsite($tenant);

    $this->actingAs(User::factory()->superAdmin()->create())
        ->postJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/website/test")
        ->assertOk()->assertJsonPath('meta.ok', true)->assertJsonPath('data.last_status', 'success');

    Http::assertSent(function (Request $request) use ($secret) {
        $expected = 'sha256='.hash_hmac('sha256', $request->header('X-Revalidate-Timestamp')[0].'.'.$request->body(), $secret);

        return $request->url() === 'https://emodbor.test/api/revalidate'
            && $request['tags'] === [WebsiteSync::ALL]
            && $request->header('X-Revalidate-Signature')[0] === $expected;
    });
});

it('reports a failing website', function () {
    Http::fake(['emodbor.test/*' => Http::response('nope', 401)]);
    $tenant = createTenant('Emod Bor');
    connectWebsite($tenant);

    $this->actingAs(User::factory()->superAdmin()->create())
        ->postJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/website/test")
        ->assertUnprocessable()->assertJsonPath('data.last_status', 'failed')->assertJsonPath('data.last_message', 'Website menjawab HTTP 401.');
});

it('queues revalidation when content changes, only for connected websites', function () {
    Queue::fake();
    $connected = createTenant('Emod Bor', ['services']);
    $other = createTenant('Lain', ['services']);
    connectWebsite($connected);

    inTenant($connected, fn () => Service::create(['name' => 'Bor', 'slug' => 'bor', 'status' => 'published']));
    inTenant($other, fn () => Service::create(['name' => 'Bor', 'slug' => 'bor', 'status' => 'published']));

    Queue::assertPushed(RevalidateTenantWebsite::class, 1);
    Queue::assertPushed(RevalidateTenantWebsite::class, fn ($job) => $job->tenantId === $connected->id && $job->tags === ['services', 'sitemap']);
});

it('is super admin only', function () {
    $tenant = createTenant('Emod Bor');

    actingInTenant(ownerOf($tenant), $tenant)->getJson("/api/v1/backoffice/admin/tenants/{$tenant->id}/website")->assertForbidden();
});
