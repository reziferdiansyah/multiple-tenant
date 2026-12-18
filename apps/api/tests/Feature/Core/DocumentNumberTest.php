<?php

use App\Core\Numbering\DocumentNumberService;
use App\Core\Tenancy\TenantContext;
use Illuminate\Support\Carbon;

it('numbers documents per tenant, type and year', function () {
    $a = createTenant('A');
    $b = createTenant('B');
    $context = app(TenantContext::class);
    $numbers = app(DocumentNumberService::class);
    $date = Carbon::parse('2026-06-01');

    $context->run($a, function () use ($numbers, $date) {
        expect($numbers->next('invoice', $date))->toBe('INV-2026-0001')
            ->and($numbers->next('invoice', $date))->toBe('INV-2026-0002')
            ->and($numbers->next('quotation', $date))->toBe('QT-2026-0001')
            ->and($numbers->next('invoice', Carbon::parse('2027-01-10')))->toBe('INV-2027-0001');
    });

    $context->run($b, fn () => expect($numbers->next('invoice', $date))->toBe('INV-2026-0001'));
});

it('uses the tenant timezone to determine the year', function () {
    $tenant = createTenant();
    // 31 Des 2026 20:00 UTC = 1 Jan 2027 03:00 WIB
    $number = app(TenantContext::class)->run($tenant, fn () => app(DocumentNumberService::class)
        ->next('invoice', Carbon::parse('2026-12-31 20:00:00', 'UTC')));

    expect($number)->toBe('INV-2027-0001');
});

it('rejects unknown document types', function () {
    $tenant = createTenant();

    app(TenantContext::class)->run($tenant, fn () => app(DocumentNumberService::class)->next('unknown'));
})->throws(InvalidArgumentException::class);
