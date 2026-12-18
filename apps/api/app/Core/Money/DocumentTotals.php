<?php

namespace App\Core\Money;

use App\Enums\DiscountType;

/**
 * Perhitungan subtotal, diskon, pajak, dan total dokumen (quotation, nanti invoice).
 * Memakai bcmath dengan string desimal agar tidak ada galat float; pembulatan half-up 2 digit.
 *
 * Urutan: subtotal item = qty x harga; diskon dari subtotal; pajak dari (subtotal - diskon).
 */
final class DocumentTotals
{
    /**
     * @param  list<array{quantity: string|int|float, unit_price: string|int|float}>  $items
     * @return array{items: list<string>, subtotal: string, discount_amount: string, tax_amount: string, total: string}
     */
    public static function calculate(array $items, DiscountType $discountType, string|int|float $discountValue, string|int|float|null $taxRate): array
    {
        $lines = [];
        $subtotal = '0';

        foreach ($items as $item) {
            $line = self::round(bcmul(self::dec($item['quantity']), self::dec($item['unit_price']), 6));
            $lines[] = $line;
            $subtotal = bcadd($subtotal, $line, 2);
        }

        $discount = match ($discountType) {
            DiscountType::Amount => self::round(self::dec($discountValue)),
            DiscountType::Percent => self::round(bcdiv(bcmul($subtotal, self::dec($discountValue), 6), '100', 6)),
        };

        // Diskon tidak boleh membuat total negatif.
        if (bccomp($discount, $subtotal, 2) > 0) {
            $discount = $subtotal;
        }

        $taxable = bcsub($subtotal, $discount, 2);
        $tax = $taxRate === null ? '0.00' : self::round(bcdiv(bcmul($taxable, self::dec($taxRate), 6), '100', 6));

        return [
            'items' => $lines,
            'subtotal' => self::round($subtotal),
            'discount_amount' => $discount,
            'tax_amount' => $tax,
            'total' => self::round(bcadd($taxable, $tax, 2)),
        ];
    }

    /** Pembulatan half-up ke 2 digit (bcmath hanya memotong). */
    public static function round(string $value): string
    {
        $offset = str_starts_with($value, '-') ? '-0.005' : '0.005';

        return bcadd($value, $offset, 2);
    }

    private static function dec(string|int|float $value): string
    {
        return is_string($value) ? $value : number_format((float) $value, 6, '.', '');
    }
}
