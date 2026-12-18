<?php

use App\Models\Customer;

it('creates numbered projects and fills the finish date on completion', function () {
    $tenant = createTenant('Emod Bor', ['customers', 'projects']);
    $owner = ownerOf($tenant);
    $customer = inTenant($tenant, fn () => Customer::create(['customer_number' => 'CUS-1', 'name' => 'Pak Budi']));

    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/projects', [
        'customer_id' => $customer->id, 'name' => 'Service pompa', 'status' => 'in_progress',
        'start_date' => '2026-12-20', 'target_end_date' => '2026-12-22', 'contract_value' => 750000,
    ])->assertCreated()
        ->assertJsonPath('data.project_number', 'PRJ-'.now()->year.'-0001')
        ->assertJsonPath('data.contract_value', '750000.00')
        ->json('data.id');

    $this->travelTo('2026-12-23 09:00');
    actingInTenant($owner, $tenant)->patchJson("/api/v1/backoffice/projects/{$id}", ['status' => 'completed'])
        ->assertOk()->assertJsonPath('data.actual_end_date', '2026-12-23');

    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/projects?status=completed')->assertJsonCount(1, 'data');
});

it('validates the schedule and tenant ownership of the customer', function () {
    $tenant = createTenant('Emod Bor', ['customers', 'projects']);
    $other = createTenant('Lain', ['customers']);
    $foreign = inTenant($other, fn () => Customer::create(['customer_number' => 'CUS-1', 'name' => 'X']));

    actingInTenant(ownerOf($tenant), $tenant)->postJson('/api/v1/backoffice/projects', [
        'customer_id' => $foreign->id, 'name' => 'Y', 'status' => 'draft',
        'start_date' => '2026-12-20', 'target_end_date' => '2026-12-10',
    ])->assertJsonValidationErrors(['customer_id', 'target_end_date']);
});

it('requires the projects module', function () {
    $tenant = createTenant('Emod Bor', ['customers']);

    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/projects')->assertForbidden();
});
