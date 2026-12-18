<?php

use App\Models\Account;
use App\Models\Customer;
use App\Models\Project;
use App\Models\Tenant;
use App\Models\User;

/**
 * Tenant dengan modul keuangan, owner, customer, dan proyek bernilai Rp 20.000.000.
 *
 * @return array{0: Tenant, 1: User, 2: Customer, 3: Project}
 */
function financeTenant(): array
{
    $tenant = createTenant('Emod Bor', ['customers', 'quotations', 'projects', 'finance']);

    [$customer, $project] = inTenant($tenant, function () {
        $customer = Customer::create(['customer_number' => 'CUS-1', 'name' => 'Pak Budi', 'status' => 'customer']);
        $project = Project::create([
            'project_number' => 'PRJ-1', 'customer_id' => $customer->id, 'name' => 'Sumur 80 m',
            'status' => 'in_progress', 'contract_value' => 20000000,
        ]);

        return [$customer, $project];
    });

    return [$tenant, ownerOf($tenant), $customer, $project];
}

function account(Tenant $tenant, string $key): Account
{
    return inTenant($tenant, fn () => Account::query()->where('system_key', $key)->firstOrFail());
}

function invoicePayload(int $customerId, array $overrides = []): array
{
    return [
        'customer_id' => $customerId,
        'title' => 'Termin 1 — DP 50%',
        'invoice_date' => '2026-12-20',
        'due_date' => '2027-01-03',
        'discount_type' => 'amount',
        'discount_value' => 0,
        'tax_rate' => null,
        'items' => [['description' => 'DP 50% pengeboran sumur', 'quantity' => 1, 'unit' => 'lot', 'unit_price' => 10000000]],
        ...$overrides,
    ];
}
