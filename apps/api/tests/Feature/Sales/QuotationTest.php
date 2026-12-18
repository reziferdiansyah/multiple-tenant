<?php

use App\Models\Customer;
use App\Models\Quotation;

function quotationPayload(int $customerId, array $overrides = []): array
{
    return [
        'customer_id' => $customerId,
        'title' => 'Pengeboran sumur 80 meter',
        'quotation_date' => '2026-12-20',
        'valid_until' => '2027-01-19',
        'discount_type' => 'percent',
        'discount_value' => 10,
        'tax_rate' => 11,
        'terms' => 'DP 50%.',
        'items' => [
            ['description' => 'Pengeboran', 'quantity' => 80, 'unit' => 'meter', 'unit_price' => 150000],
            ['description' => 'Pompa satelit', 'quantity' => 1, 'unit' => 'unit', 'unit_price' => 2500000],
        ],
        ...$overrides,
    ];
}

function salesTenant(): array
{
    $tenant = createTenant('Emod Bor', ['customers', 'quotations', 'projects']);
    $customer = inTenant($tenant, fn () => Customer::create(['customer_number' => 'CUS-1', 'name' => 'Pak Budi', 'status' => 'prospect']));

    return [$tenant, ownerOf($tenant), $customer];
}

it('creates a draft with totals calculated by the server', function () {
    [$tenant, $owner, $customer] = salesTenant();

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id, ['total' => 1]))
        ->assertCreated()
        ->assertJsonPath('data.quotation_number', 'QT-'.now()->year.'-0001')
        ->assertJsonPath('data.status', 'draft')
        ->assertJsonPath('data.subtotal', '14500000.00')
        ->assertJsonPath('data.discount_amount', '1450000.00')
        ->assertJsonPath('data.tax_amount', '1435500.00')
        ->assertJsonPath('data.total', '14485500.00')
        ->assertJsonPath('data.items.0.subtotal', '12000000.00')
        ->assertJsonCount(2, 'data.items');
});

it('validates items and percent discount', function () {
    [$tenant, $owner, $customer] = salesTenant();

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id, [
        'items' => [], 'discount_value' => 150,
    ]))->assertJsonValidationErrors(['items', 'discount_value']);
});

it('runs the send and approve flow and locks the document', function () {
    [$tenant, $owner, $customer] = salesTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id))->json('data.id');

    actingInTenant($owner, $tenant)->putJson("/api/v1/backoffice/quotations/{$id}", quotationPayload($customer->id, ['title' => 'Ubah']))
        ->assertOk()->assertJsonPath('data.title', 'Ubah');

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/send")->assertOk()->assertJsonPath('data.status', 'sent');
    actingInTenant($owner, $tenant)->putJson("/api/v1/backoffice/quotations/{$id}", quotationPayload($customer->id))->assertUnprocessable();
    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/quotations/{$id}")->assertUnprocessable();

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/approve")->assertOk()->assertJsonPath('data.status', 'approved');
    expect($customer->refresh()->status->value)->toBe('customer')->and($customer->converted_at)->not->toBeNull();
});

it('shows expired quotations and refuses to approve them', function () {
    [$tenant, $owner, $customer] = salesTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id, [
        'quotation_date' => '2026-11-01', 'valid_until' => '2026-11-30',
    ]))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/send");

    $this->travelTo('2026-12-20 10:00');
    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/quotations?status=expired')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.display_status', 'expired');
    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/quotations?status=sent')->assertJsonCount(0, 'data');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/approve")->assertUnprocessable();
});

it('duplicates into a new draft', function () {
    [$tenant, $owner, $customer] = salesTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/send");

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/duplicate")
        ->assertCreated()
        ->assertJsonPath('data.status', 'draft')
        ->assertJsonPath('data.quotation_number', 'QT-'.now()->year.'-0002')
        ->assertJsonPath('data.total', '14485500.00')
        ->assertJsonCount(2, 'data.items');
});

it('converts an approved quotation into exactly one project', function () {
    [$tenant, $owner, $customer] = salesTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id))->json('data.id');

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/convert")->assertUnprocessable();

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/send");
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/approve");

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/convert")
        ->assertCreated()
        ->assertJsonPath('data.project_number', 'PRJ-'.now()->year.'-0001')
        ->assertJsonPath('data.customer.id', $customer->id)
        ->assertJsonPath('data.contract_value', '14485500.00')
        ->assertJsonPath('data.status', 'approved');

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/convert")
        ->assertUnprocessable()->assertJsonPath('message', 'Penawaran ini sudah dijadikan proyek.');
    actingInTenant($owner, $tenant)->getJson("/api/v1/backoffice/quotations/{$id}")->assertJsonPath('data.project.project_number', 'PRJ-'.now()->year.'-0001');
});

it('exports a pdf whose total matches the database', function () {
    [$tenant, $owner, $customer] = salesTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id))->json('data.id');

    $response = actingInTenant($owner, $tenant)->get("/api/v1/backoffice/quotations/{$id}/pdf")->assertOk();

    expect($response->headers->get('content-type'))->toBe('application/pdf')
        ->and($response->headers->get('content-disposition'))->toContain('QT-'.now()->year.'-0001.pdf');

    $html = view('pdf.quotation', [
        'quotation' => Quotation::withoutGlobalScopes()->with(['customer', 'items'])->find($id),
        'profile' => null, 'companyName' => 'Emod Bor', 'logoPath' => null,
    ])->render();
    expect($html)->toContain('Rp14.485.500')->toContain('-Rp1.450.000')->toContain('Pajak (11%)');
});

it('lets sales staff draft and send but not approve', function () {
    [$tenant, , $customer] = salesTenant();
    $sales = addMember($tenant, 'sales');
    $id = actingInTenant($sales, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id))->assertCreated()->json('data.id');

    actingInTenant($sales, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/send")->assertOk();
    actingInTenant($sales, $tenant)->postJson("/api/v1/backoffice/quotations/{$id}/approve")->assertForbidden();
});

it('blocks deleting a customer with quotations', function () {
    [$tenant, $owner, $customer] = salesTenant();
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id));

    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/customers/{$customer->id}")->assertUnprocessable();
});

it('filters quotations by quotation date range', function () {
    [$tenant, $owner, $customer] = salesTenant();
    foreach (['2026-09-10', '2026-12-02'] as $date) {
        actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/quotations', quotationPayload($customer->id, ['quotation_date' => $date, 'valid_until' => null]))
            ->assertCreated();
    }

    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/quotations?date_from=2026-12-01&date_to=2026-12-31')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.quotation_date', '2026-12-02');
});
