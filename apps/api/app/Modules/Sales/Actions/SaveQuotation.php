<?php

namespace App\Modules\Sales\Actions;

use App\Core\Money\DocumentTotals;
use App\Core\Numbering\DocumentNumberService;
use App\Enums\DiscountType;
use App\Models\Quotation;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Membuat atau memperbarui draf penawaran beserta item dan totalnya.
 */
class SaveQuotation
{
    public function __construct(private readonly DocumentNumberService $numbers) {}

    /**
     * @param  array<string, mixed>  $data  hasil QuotationRequest
     */
    public function handle(array $data, ?Quotation $quotation = null, ?int $userId = null): Quotation
    {
        return DB::transaction(function () use ($data, $quotation, $userId): Quotation {
            /** @var list<array{description: string, quantity: string, unit?: string|null, unit_price: string}> $items */
            $items = array_values($data['items']);
            $totals = DocumentTotals::calculate(
                $items,
                DiscountType::from($data['discount_type']),
                (string) $data['discount_value'],
                isset($data['tax_rate']) ? (string) $data['tax_rate'] : null,
            );

            $attributes = [
                ...Arr::except($data, ['items']),
                'subtotal' => $totals['subtotal'],
                'discount_amount' => $totals['discount_amount'],
                'tax_amount' => $totals['tax_amount'],
                'total' => $totals['total'],
            ];

            if ($quotation === null) {
                $quotation = Quotation::create([
                    ...$attributes,
                    'quotation_number' => $this->numbers->next('quotation'),
                    'created_by' => $userId,
                ]);
            } else {
                $quotation->update($attributes);
                $quotation->items()->delete();
            }

            foreach ($items as $index => $item) {
                $quotation->items()->create([
                    'description' => $item['description'],
                    'quantity' => (string) $item['quantity'],
                    'unit' => $item['unit'] ?? null,
                    'unit_price' => (string) $item['unit_price'],
                    'subtotal' => $totals['items'][$index],
                    'sort_order' => $index + 1,
                ]);
            }

            return $quotation;
        });
    }
}
