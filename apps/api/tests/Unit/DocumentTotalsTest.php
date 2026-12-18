<?php

use App\Core\Money\DocumentTotals;
use App\Enums\DiscountType;

it('sums line items with half-up rounding', function () {
    $totals = DocumentTotals::calculate([
        ['quantity' => '3', 'unit_price' => '0.335'],   // 1.005 → 1.01
        ['quantity' => '1.5', 'unit_price' => '1000000'],
    ], DiscountType::Amount, '0', null);

    expect($totals['items'])->toBe(['1.01', '1500000.00'])
        ->and($totals['subtotal'])->toBe('1500001.01')
        ->and($totals['total'])->toBe('1500001.01');
});

it('applies a percent discount before tax', function () {
    $totals = DocumentTotals::calculate([
        ['quantity' => '80', 'unit_price' => '150000'],  // 12.000.000
        ['quantity' => '1', 'unit_price' => '2500000'],
    ], DiscountType::Percent, '10', '11');

    expect($totals['subtotal'])->toBe('14500000.00')
        ->and($totals['discount_amount'])->toBe('1450000.00')
        ->and($totals['tax_amount'])->toBe('1435500.00')
        ->and($totals['total'])->toBe('14485500.00');
});

it('caps an amount discount at the subtotal', function () {
    $totals = DocumentTotals::calculate([['quantity' => '1', 'unit_price' => '500000']], DiscountType::Amount, '750000', '11');

    expect($totals['discount_amount'])->toBe('500000.00')
        ->and($totals['tax_amount'])->toBe('0.00')
        ->and($totals['total'])->toBe('0.00');
});

it('accepts numeric input types', function () {
    $totals = DocumentTotals::calculate([['quantity' => 2, 'unit_price' => 1250.5]], DiscountType::Amount, 1, 0);

    expect($totals['subtotal'])->toBe('2501.00')->and($totals['total'])->toBe('2500.00');
});
