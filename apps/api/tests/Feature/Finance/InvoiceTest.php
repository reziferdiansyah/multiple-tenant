<?php

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => $this->travelTo('2026-12-20 10:00'));

function payment(int $invoiceId, $tenant, array $overrides = []): array
{
    return [
        'invoice_id' => $invoiceId,
        'payment_date' => '2026-12-20',
        'amount' => 4000000,
        'method' => 'transfer',
        'cash_account_id' => account($tenant, 'bank')->id,
        'income_account_id' => account($tenant, 'service_income')->id,
        ...$overrides,
    ];
}

it('creates several termin invoices for one project', function () {
    [$tenant, $owner, $customer, $project] = financeTenant();

    foreach ([1, 2] as $termin) {
        actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id, [
            'project_id' => $project->id, 'title' => "Termin {$termin}",
        ]))->assertCreated()->assertJsonPath('data.invoice_number', "INV-2026-000{$termin}")->assertJsonPath('data.total', '10000000.00');
    }

    actingInTenant($owner, $tenant)->getJson("/api/v1/backoffice/invoices?project_id={$project->id}")->assertJsonCount(2, 'data');
});

it('refuses a project that belongs to another customer', function () {
    [$tenant, $owner, , $project] = financeTenant();
    $other = inTenant($tenant, fn () => Customer::create(['customer_number' => 'CUS-2', 'name' => 'Bu Sari']));

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($other->id, ['project_id' => $project->id]))
        ->assertJsonValidationErrors('project_id');
});

it('locks issued invoices and records payments until paid', function () {
    [$tenant, $owner, $customer] = financeTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->json('data.id');

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant))
        ->assertUnprocessable()->assertJsonPath('message', 'Terbitkan invoice dulu sebelum mencatat pembayaran.');

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue")->assertOk()->assertJsonPath('data.status', 'issued');
    actingInTenant($owner, $tenant)->putJson("/api/v1/backoffice/invoices/{$id}", invoicePayload($customer->id))->assertUnprocessable();
    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/invoices/{$id}")->assertUnprocessable();

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant))
        ->assertCreated()->assertJsonPath('data.payment_number', 'PAY-2026-0001');
    actingInTenant($owner, $tenant)->getJson("/api/v1/backoffice/invoices/{$id}")
        ->assertJsonPath('data.status', 'partial')->assertJsonPath('data.paid_amount', '4000000.00')->assertJsonPath('data.balance', '6000000.00');

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant, ['amount' => 6000001]))
        ->assertUnprocessable()->assertJsonPath('message', 'Jumlah pembayaran melebihi sisa tagihan (Rp 6.000.000).');

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant, ['amount' => 6000000, 'method' => 'cash', 'cash_account_id' => account($tenant, 'cash')->id]))
        ->assertCreated();
    actingInTenant($owner, $tenant)->getJson("/api/v1/backoffice/invoices/{$id}")
        ->assertJsonPath('data.status', 'paid')->assertJsonPath('data.balance', '0.00')->assertJsonCount(2, 'data.payments');
});

it('reverts the status when a payment is deleted', function () {
    [$tenant, $owner, $customer] = financeTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue");
    $paymentId = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant, ['amount' => 10000000]))->json('data.id');
    expect(inTenant($tenant, fn () => Invoice::find($id))->status->value)->toBe('paid');

    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/payments/{$paymentId}")->assertNoContent();

    $invoice = inTenant($tenant, fn () => Invoice::find($id));
    expect($invoice->status->value)->toBe('issued')->and($invoice->paid_amount)->toBe('0.00')->and($invoice->paid_at)->toBeNull();
});

it('cancels only invoices without payments', function () {
    [$tenant, $owner, $customer] = financeTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue");
    $paymentId = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant))->json('data.id');

    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/cancel")->assertUnprocessable();

    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/payments/{$paymentId}");
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/cancel", ['reason' => 'Salah nominal'])
        ->assertOk()->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.cancel_reason', 'Salah nominal');
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant))->assertUnprocessable();
});

it('marks unpaid invoices past the due date as overdue', function () {
    [$tenant, $owner, $customer] = financeTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue");

    $this->travelTo('2027-01-04 09:00');
    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/invoices?status=overdue')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.display_status', 'overdue');
});

it('exports an invoice pdf with the remaining balance', function () {
    [$tenant, $owner, $customer] = financeTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue");
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant));

    $response = actingInTenant($owner, $tenant)->get("/api/v1/backoffice/invoices/{$id}/pdf")->assertOk();
    expect($response->headers->get('content-type'))->toBe('application/pdf');

    $html = view('pdf.invoice', [
        'invoice' => Invoice::withoutGlobalScopes()->with(['customer', 'items', 'project'])->find($id),
        'profile' => null, 'companyName' => 'Emod Bor', 'logoPath' => null,
    ])->render();
    expect($html)->toContain('INVOICE')->toContain('Sisa tagihan')->toContain('Rp6.000.000');
});

it('stores payment proof on the private disk', function () {
    Storage::fake('private');
    [$tenant, $owner, $customer] = financeTenant();
    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->json('data.id');
    actingInTenant($owner, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue");

    $response = actingInTenant($owner, $tenant)->post('/api/v1/backoffice/payments', [
        ...payment($id, $tenant),
        'proof' => UploadedFile::fake()->image('bukti.jpg'),
    ], ['Accept' => 'application/json'])->assertCreated();

    expect($response->json('data.proof.url'))->toContain('signature=');
    Storage::disk('private')->assertExists(
        Media::withoutGlobalScopes()->find($response->json('data.proof.id'))->file_path
    );
});

it('lets the finance role record payments but not delete them', function () {
    [$tenant, , $customer] = financeTenant();
    $finance = addMember($tenant, 'finance');
    $id = actingInTenant($finance, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id))->assertCreated()->json('data.id');
    actingInTenant($finance, $tenant)->postJson("/api/v1/backoffice/invoices/{$id}/issue")->assertOk();
    $paymentId = actingInTenant($finance, $tenant)->postJson('/api/v1/backoffice/payments', payment($id, $tenant))->assertCreated()->json('data.id');

    actingInTenant($finance, $tenant)->deleteJson("/api/v1/backoffice/payments/{$paymentId}")->assertForbidden();
    actingInTenant(addMember($tenant, 'sales'), $tenant)->getJson('/api/v1/backoffice/invoices')->assertForbidden();
});

it('filters invoices by invoice date range', function () {
    [$tenant, $owner, $customer] = financeTenant();
    foreach (['2026-10-05', '2026-12-01', '2026-12-15'] as $date) {
        actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id, ['invoice_date' => $date, 'due_date' => null]))->assertCreated();
    }

    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/invoices?date_from=2026-12-01&date_to=2026-12-31')->assertJsonCount(2, 'data');
    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/invoices?date_to=2026-11-30')->assertJsonCount(1, 'data');
});
