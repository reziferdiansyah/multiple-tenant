<?php

namespace App\Modules\Sales\Http\Resources;

use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Project
 */
class ProjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_number' => $this->project_number,
            'name' => $this->name,
            'description' => $this->description,
            'location' => $this->location,
            'customer' => $this->whenLoaded('customer', fn () => [
                'id' => $this->customer->id,
                'customer_number' => $this->customer->customer_number,
                'name' => $this->customer->name,
            ]),
            'customer_id' => $this->customer_id,
            'quotation' => $this->whenLoaded('quotation', fn () => $this->quotation ? [
                'id' => $this->quotation->id,
                'quotation_number' => $this->quotation->quotation_number,
                'total' => $this->quotation->total,
            ] : null),
            'quotation_id' => $this->quotation_id,
            'start_date' => $this->start_date?->toDateString(),
            'target_end_date' => $this->target_end_date?->toDateString(),
            'actual_end_date' => $this->actual_end_date?->toDateString(),
            'status' => $this->status->value,
            'contract_value' => $this->contract_value,
            'notes' => $this->notes,
            'finance' => $this->when($this->getAttribute('finance') === true, function (): array {
                $money = fn (mixed $value): string => bcadd((string) ($value ?? 0), '0', 2);
                $expenses = $money($this->getAttribute('expense_total'));
                $invoiced = $money($this->getAttribute('invoiced_total'));

                return [
                    'invoiced' => $invoiced,
                    'paid' => $money($this->getAttribute('paid_total')),
                    'expenses' => $expenses,
                    'uninvoiced' => bcsub($money($this->contract_value), $invoiced, 2),
                    'profit' => bcsub($money($this->contract_value), $expenses, 2),
                    'invoices_count' => (int) $this->getAttribute('invoices_count'),
                    'expenses_count' => (int) $this->getAttribute('expenses_count'),
                ];
            }),
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
