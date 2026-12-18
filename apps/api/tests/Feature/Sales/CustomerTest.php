<?php

use App\Models\Customer;
use App\Models\LeadSource;

it('seeds default lead sources for every new tenant', function () {
    $tenant = createTenant('Emod Bor', ['customers']);

    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/lead-sources')
        ->assertOk()
        ->assertJsonCount(count(config('defaults.lead_sources')), 'data')
        ->assertJsonPath('data.0.name', 'Facebook');
});

it('numbers customers per tenant and year and records conversion', function () {
    $tenant = createTenant('Emod Bor', ['customers']);
    $owner = ownerOf($tenant);
    $source = inTenant($tenant, fn () => LeadSource::where('slug', 'facebook')->firstOrFail());
    $year = now()->year;

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/customers', [
        'name' => 'Pak Budi', 'whatsapp' => '0812-3456-7890', 'status' => 'lead',
        'lead_source_id' => $source->id, 'contact_channel' => 'whatsapp',
    ])->assertCreated()
        ->assertJsonPath('data.customer_number', "CUS-{$year}-0001")
        ->assertJsonPath('data.lead_source.name', 'Facebook')
        ->assertJsonPath('data.converted_at', null);

    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/customers', ['name' => 'Bu Sari', 'status' => 'prospect'])
        ->assertJsonPath('data.customer_number', "CUS-{$year}-0002")->json('data.id');

    $converted = actingInTenant($owner, $tenant)->patchJson("/api/v1/backoffice/customers/{$id}", ['status' => 'customer'])
        ->assertOk()->json('data.converted_at');
    expect($converted)->not->toBeNull();

    // Kembali ke prospect lalu customer lagi: tanggal konversi pertama tetap.
    actingInTenant($owner, $tenant)->patchJson("/api/v1/backoffice/customers/{$id}", ['status' => 'inactive']);
    actingInTenant($owner, $tenant)->patchJson("/api/v1/backoffice/customers/{$id}", ['status' => 'customer'])
        ->assertJsonPath('data.converted_at', $converted);
});

it('finds customers by phone digits regardless of formatting', function () {
    $tenant = createTenant('Emod Bor', ['customers']);
    inTenant($tenant, function () {
        Customer::create(['customer_number' => 'CUS-1', 'name' => 'Pak Budi', 'whatsapp' => '0812-3456-7890']);
        Customer::create(['customer_number' => 'CUS-2', 'name' => 'Bu Sari', 'phone' => '021 555 1234']);
    });

    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/customers?search=34567')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Pak Budi');
});

it('does not expose another tenant\'s customers or lead sources', function () {
    $a = createTenant('A', ['customers']);
    $b = createTenant('B', ['customers']);
    $customer = inTenant($a, fn () => Customer::create(['customer_number' => 'CUS-1', 'name' => 'Rahasia']));
    $sourceA = inTenant($a, fn () => LeadSource::firstOrFail());

    actingInTenant(ownerOf($b), $b)->getJson("/api/v1/backoffice/customers/{$customer->id}")->assertNotFound();
    actingInTenant(ownerOf($b), $b)->postJson('/api/v1/backoffice/customers', [
        'name' => 'X', 'status' => 'lead', 'lead_source_id' => $sourceA->id,
    ])->assertJsonValidationErrors('lead_source_id');
});

it('only deactivates lead sources that are in use', function () {
    $tenant = createTenant('Emod Bor', ['customers']);
    $owner = ownerOf($tenant);
    [$used, $unused] = inTenant($tenant, function () {
        $used = LeadSource::where('slug', 'tiktok')->firstOrFail();
        Customer::create(['customer_number' => 'CUS-1', 'name' => 'A', 'lead_source_id' => $used->id]);

        return [$used, LeadSource::where('slug', 'walk-in')->firstOrFail()];
    });

    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/lead-sources/{$used->id}")->assertUnprocessable();
    actingInTenant($owner, $tenant)->patchJson("/api/v1/backoffice/lead-sources/{$used->id}", ['is_active' => false])
        ->assertOk()->assertJsonPath('data.is_active', false);
    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/lead-sources/{$unused->id}")->assertNoContent();
});

it('keeps sales staff from managing lead sources', function () {
    $tenant = createTenant('Emod Bor', ['customers']);
    $sales = addMember($tenant, 'sales');

    actingInTenant($sales, $tenant)->getJson('/api/v1/backoffice/customers')->assertOk();
    actingInTenant($sales, $tenant)->postJson('/api/v1/backoffice/lead-sources', ['name' => 'Brosur'])->assertForbidden();
});
