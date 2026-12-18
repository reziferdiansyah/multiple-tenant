<?php

namespace App\Modules\Finance\Actions;

use App\Core\Money\DocumentTotals;
use App\Core\Numbering\DocumentNumberService;
use App\Enums\DiscountType;
use App\Models\Invoice;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Membuat atau memperbarui draf invoice beserta item dan totalnya.
 */
class SaveInvoice
{
    public function __construct(private readonly DocumentNumberService $numbers) {}

    /**
     * @param  array<string, mixed>  $data  hasil InvoiceRequest
     */
    public function handle(array $data, ?Invoice $invoice = null, ?int $userId = null): Invoice
    {
        return DB::transaction(function () use ($data, $invoice, $userId): Invoice {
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

            if ($invoice === null) {
                $invoice = Invoice::create([
                    ...$attributes,
                    'invoice_number' => $this->numbers->next('invoice'),
                    'created_by' => $userId,
                ]);
            } else {
                $invoice->update($attributes);
                $invoice->items()->delete();
            }

            foreach ($items as $index => $item) {
                $invoice->items()->create([
                    'description' => $item['description'],
                    'quantity' => (string) $item['quantity'],
                    'unit' => $item['unit'] ?? null,
                    'unit_price' => (string) $item['unit_price'],
                    'subtotal' => $totals['items'][$index],
                    'sort_order' => $index + 1,
                ]);
            }

            return $invoice;
        });
    }
}
