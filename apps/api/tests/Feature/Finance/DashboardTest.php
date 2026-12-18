<?php

use App\Models\Customer;
use App\Models\LeadSource;

beforeEach(fn () => $this->travelTo('2026-12-20 10:00'));

it('matches hand-calculated numbers', function () {
    [$tenant, $owner, $customer, $project] = financeTenant();
    $api = fn () => actingInTenant($owner, $tenant);

    inTenant($tenant, function () {
        $facebook = LeadSource::where('slug', 'facebook')->first();
        Customer::create(['customer_number' => 'CUS-2', 'name' => 'Lead A', 'status' => 'lead', 'lead_source_id' => $facebook->id]);
        Customer::create(['customer_number' => 'CUS-3', 'name' => 'Lead B', 'status' => 'customer', 'lead_source_id' => $facebook->id]);
    });

    // Invoice 10 jt, dibayar 4 jt (Desember). Invoice kedua 5 jt terlambat (jatuh tempo November).
    $a = $api()->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id, ['project_id' => $project->id]))->json('data.id');
    $api()->postJson("/api/v1/backoffice/invoices/{$a}/issue");
    $api()->postJson('/api/v1/backoffice/payments', [
        'invoice_id' => $a, 'payment_date' => '2026-12-19', 'amount' => 4000000, 'method' => 'transfer',
        'cash_account_id' => account($tenant, 'bank')->id, 'income_account_id' => account($tenant, 'service_income')->id,
    ])->assertCreated();
    $b = $api()->postJson('/api/v1/backoffice/invoices', invoicePayload($customer->id, [
        'invoice_date' => '2026-11-01', 'due_date' => '2026-11-15',
        'items' => [['description' => 'Servis pompa', 'quantity' => 1, 'unit_price' => 5000000]],
    ]))->json('data.id');
    $api()->postJson("/api/v1/backoffice/invoices/{$b}/issue");

    // Pengeluaran: 1 jt November (proyek), 250 rb Desember (bensin).
    $api()->postJson('/api/v1/backoffice/expenses', [
        'expense_date' => '2026-11-10', 'account_id' => account($tenant, 'labor')->id, 'cash_account_id' => account($tenant, 'cash')->id,
        'amount' => 1000000, 'description' => 'Upah', 'project_id' => $project->id,
    ]);
    $api()->postJson('/api/v1/backoffice/expenses', [
        'expense_date' => '2026-12-05', 'account_id' => account($tenant, 'fuel')->id, 'cash_account_id' => account($tenant, 'cash')->id,
        'amount' => 250000, 'description' => 'Solar',
    ]);

    $data = $api()->getJson('/api/v1/backoffice/dashboard?months=3')->assertOk()->json('data');

    expect($data['sales'])->toMatchArray(['customers' => 2, 'open_leads' => 1])
        ->and($data['projects']['in_progress'])->toBe(1)
        ->and($data['finance']['outstanding'])->toBe(['count' => 2, 'amount' => '11000000.00'])
        ->and($data['finance']['overdue'])->toBe(['count' => 1, 'amount' => '5000000.00'])
        ->and($data['finance']['cash_total'])->toBe('2750000.00')
        ->and($data['finance']['cashflow'])->toBe([
            ['month' => '2026-10', 'in' => '0.00', 'out' => '0.00', 'net' => '0.00'],
            ['month' => '2026-11', 'in' => '0.00', 'out' => '1000000.00', 'net' => '-1000000.00'],
            ['month' => '2026-12', 'in' => '4000000.00', 'out' => '250000.00', 'net' => '3750000.00'],
        ])
        ->and($data['finance']['top_expenses_this_month'][0])->toMatchArray(['name' => 'Bensin & Solar', 'total' => '250000.00'])
        ->and($data['profitability'][0])->toMatchArray([
            'contract_value' => '20000000.00', 'invoiced' => '10000000.00', 'paid' => '4000000.00',
            'expenses' => '1000000.00', 'profit' => '19000000.00', 'margin' => 95.0,
        ])
        ->and($data['lead_sources'][0])->toMatchArray(['name' => 'Facebook', 'leads' => 2, 'converted' => 1, 'rate' => 50.0]);
});

it('hides finance numbers from roles without reports access', function () {
    [$tenant] = financeTenant();

    $data = actingInTenant(addMember($tenant, 'sales'), $tenant)->getJson('/api/v1/backoffice/dashboard')->assertOk()->json('data');

    expect($data)->toHaveKeys(['sales', 'projects', 'lead_sources'])->not->toHaveKey('finance')->not->toHaveKey('profitability');
});
