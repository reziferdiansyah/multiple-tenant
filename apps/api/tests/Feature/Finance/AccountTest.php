<?php

use App\Models\Account;

it('seeds basic accounts for every new tenant', function () {
    [$tenant, $owner] = financeTenant();

    $response = actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/accounts')->assertOk();

    expect(collect($response->json('data'))->pluck('name'))
        ->toContain('Kas Tunai', 'Rekening Bank', 'Pendapatan Jasa', 'Bensin & Solar', 'Upah Pekerja')
        ->and($response->json('data.0.type'))->toBe('cash')
        ->and($response->json('data.0.balance'))->toBe('0.00');
});

it('lets the tenant add accounts and blocks duplicates', function () {
    [$tenant, $owner] = financeTenant();

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/accounts', ['type' => 'expense', 'name' => 'Oli Mesin', 'code' => '5-110'])
        ->assertCreated()->assertJsonPath('data.is_default', false);
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/accounts', ['type' => 'expense', 'name' => 'Oli Mesin'])
        ->assertJsonValidationErrors('name');
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/accounts', ['type' => 'cash', 'name' => 'Kas Kecil', 'code' => '5-110'])
        ->assertJsonValidationErrors('code');
});

it('keeps default and used accounts, deletes unused ones', function () {
    [$tenant, $owner, , $project] = financeTenant();
    $fuel = account($tenant, 'fuel');

    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/accounts/{$fuel->id}")->assertUnprocessable();

    $custom = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/accounts', ['type' => 'expense', 'name' => 'Oli'])->json('data.id');
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/expenses', [
        'expense_date' => '2026-12-18', 'account_id' => $custom, 'cash_account_id' => account($tenant, 'cash')->id,
        'amount' => 50000, 'description' => 'Oli mesin bor', 'project_id' => $project->id,
    ])->assertCreated();
    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/accounts/{$custom}")->assertUnprocessable();

    $unused = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/accounts', ['type' => 'expense', 'name' => 'Parkir'])->json('data.id');
    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/accounts/{$unused}")->assertNoContent();
    expect(inTenant($tenant, fn () => Account::find($unused)))->toBeNull();
});

it('rejects an expense posted to a non-expense account', function () {
    [$tenant, $owner] = financeTenant();

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/expenses', [
        'expense_date' => '2026-12-18', 'account_id' => account($tenant, 'cash')->id, 'cash_account_id' => account($tenant, 'fuel')->id,
        'amount' => 50000, 'description' => 'Salah akun',
    ])->assertJsonValidationErrors(['account_id', 'cash_account_id']);
});
