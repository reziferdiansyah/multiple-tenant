<?php

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => $this->travelTo('2026-12-20 10:00'));

function expense($tenant, array $overrides = []): array
{
    return [
        'expense_date' => '2026-12-18',
        'account_id' => account($tenant, 'fuel')->id,
        'cash_account_id' => account($tenant, 'cash')->id,
        'amount' => 250000,
        'description' => 'Solar mesin bor',
        'paid_to' => 'SPBU Cibinong',
        ...$overrides,
    ];
}

it('filters expenses by project, account, and date range with a total', function () {
    [$tenant, $owner, , $project] = financeTenant();
    $api = fn () => actingInTenant($owner, $tenant);

    $api()->postJson('/api/v1/backoffice/expenses', expense($tenant, ['project_id' => $project->id]))
        ->assertCreated()->assertJsonPath('data.expense_number', 'EXP-2026-0001');
    $api()->postJson('/api/v1/backoffice/expenses', expense($tenant, ['project_id' => $project->id, 'account_id' => account($tenant, 'labor')->id, 'amount' => 1500000]));
    $api()->postJson('/api/v1/backoffice/expenses', expense($tenant, ['expense_date' => '2026-11-02', 'amount' => 100000]));

    $api()->getJson("/api/v1/backoffice/expenses?project_id={$project->id}")
        ->assertJsonCount(2, 'data')->assertJsonPath('summary.total_amount', '1750000.00');
    $api()->getJson('/api/v1/backoffice/expenses?account_id='.account($tenant, 'fuel')->id)
        ->assertJsonCount(2, 'data')->assertJsonPath('summary.total_amount', '350000.00');
    $api()->getJson('/api/v1/backoffice/expenses?date_from=2026-12-01&date_to=2026-12-31')->assertJsonCount(2, 'data');
    $api()->getJson('/api/v1/backoffice/expenses?search=SPBU')->assertJsonCount(3, 'data');
});

it('refuses future dates and updates with a new private attachment', function () {
    Storage::fake('private');
    [$tenant, $owner] = financeTenant();

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/expenses', expense($tenant, ['expense_date' => '2026-12-25']))
        ->assertJsonValidationErrors('expense_date');

    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/expenses', expense($tenant))->json('data.id');

    actingInTenant($owner, $tenant)->post("/api/v1/backoffice/expenses/{$id}", [
        ...expense($tenant, ['amount' => 300000]),
        '_method' => 'PATCH',
        'attachment' => UploadedFile::fake()->create('nota.pdf', 100, 'application/pdf'),
    ], ['Accept' => 'application/json'])
        ->assertOk()->assertJsonPath('data.amount', '300000.00')->assertJsonPath('data.attachment.file_name', 'nota.pdf');

    actingInTenant($owner, $tenant)->post("/api/v1/backoffice/expenses/{$id}", [...expense($tenant), '_method' => 'PATCH', 'remove_attachment' => '1'], ['Accept' => 'application/json'])
        ->assertOk()->assertJsonPath('data.attachment', null);
});

it('reduces the cash balance and shows project profit', function () {
    [$tenant, $owner, , $project] = financeTenant();
    actingInTenant($owner, $tenant)->patchJson('/api/v1/backoffice/accounts/'.account($tenant, 'cash')->id, ['opening_balance' => 1000000])->assertOk();
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/expenses', expense($tenant, ['project_id' => $project->id]));

    $cash = collect(actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/accounts')->json('data'))->firstWhere('name', 'Kas Tunai');
    expect($cash['balance'])->toBe('750000.00')->and($cash['usage_count'])->toBe(1);

    actingInTenant($owner, $tenant)->getJson("/api/v1/backoffice/projects/{$project->id}")
        ->assertJsonPath('data.finance.expenses', '250000.00')
        ->assertJsonPath('data.finance.profit', '19750000.00')
        ->assertJsonPath('data.finance.uninvoiced', '20000000.00');
});
