<?php

namespace App\Modules\Sales\Http\Requests;

use App\Core\Tenancy\TenantRules;
use App\Enums\DiscountType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Draf penawaran. Total selalu dihitung ulang di server (DocumentTotals).
 */
class QuotationRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'customer_id' => ['required', 'integer', TenantRules::exists('customers')],
            'title' => ['required', 'string', 'max:200'],
            'quotation_date' => ['required', 'date'],
            'valid_until' => ['nullable', 'date', 'after_or_equal:quotation_date'],
            'discount_type' => ['required', Rule::enum(DiscountType::class)],
            'discount_value' => ['required', 'numeric', 'min:0', 'max:9999999999999', Rule::when($this->input('discount_type') === 'percent', ['max:100'])],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'terms' => ['nullable', 'string', 'max:5000'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.description' => ['required', 'string', 'max:500'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0', 'max:9999999999'],
            'items.*.unit' => ['nullable', 'string', 'max:30'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:9999999999999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => 'Tambahkan minimal satu item pekerjaan.',
            'items.min' => 'Tambahkan minimal satu item pekerjaan.',
            'items.*.description.required' => 'Isi uraian pekerjaan.',
            'items.*.quantity.gt' => 'Jumlah harus lebih dari 0.',
            'valid_until.after_or_equal' => 'Tanggal berlaku harus sama atau setelah tanggal penawaran.',
            'discount_value.max' => 'Diskon persen paling besar 100.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'items.*.quantity' => 'jumlah',
            'items.*.unit_price' => 'harga satuan',
        ];
    }
}
