<?php

namespace App\Modules\Finance\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Payment
 */
class PaymentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'payment_number' => $this->payment_number,
            'invoice_id' => $this->invoice_id,
            'invoice' => $this->whenLoaded('invoice', fn () => [
                'id' => $this->invoice->id,
                'invoice_number' => $this->invoice->invoice_number,
                'title' => $this->invoice->title,
                'customer' => $this->invoice->relationLoaded('customer') ? [
                    'id' => $this->invoice->customer->id,
                    'name' => $this->invoice->customer->name,
                ] : null,
            ]),
            'payment_date' => $this->payment_date->toDateString(),
            'amount' => $this->amount,
            'method' => $this->method->value,
            'cash_account' => $this->whenLoaded('cashAccount', fn () => ['id' => $this->cashAccount->id, 'name' => $this->cashAccount->name]),
            'income_account' => $this->whenLoaded('incomeAccount', fn () => ['id' => $this->incomeAccount->id, 'name' => $this->incomeAccount->name]),
            'reference' => $this->reference,
            'notes' => $this->notes,
            'proof' => $this->whenLoaded('proof', fn () => $this->proof ? new FileResource($this->proof) : null),
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
