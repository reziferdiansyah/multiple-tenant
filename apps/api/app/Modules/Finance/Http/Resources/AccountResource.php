<?php

namespace App\Modules\Finance\Http\Resources;

use App\Models\Account;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Account
 */
class AccountResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'code' => $this->code,
            'name' => $this->name,
            'description' => $this->description,
            'is_active' => $this->is_active,
            'is_default' => $this->system_key !== null,
            'opening_balance' => $this->opening_balance,
            // Diisi AccountController::index (withSum) — hanya bermakna untuk akun kas & bank.
            'balance' => $this->when($this->getAttribute('balance') !== null, fn () => $this->getAttribute('balance')),
            'usage_count' => $this->when($this->getAttribute('usage_count') !== null, fn () => (int) $this->getAttribute('usage_count')),
        ];
    }
}
