<?php

namespace App\Modules\Finance\Http\Requests;

use App\Core\Tenancy\TenantRules;
use App\Enums\DiscountType;
use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Draf invoice. Total selalu dihitung ulang di server (DocumentTotals).
 */
class InvoiceRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'customer_id' => ['required', 'integer', TenantRules::exists('customers')],
            'project_id' => ['nullable', 'integer', TenantRules::exists('business_projects')],
            'title' => ['required', 'string', 'max:200'],
            'invoice_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date', 'after_or_equal:invoice_date'],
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
     * Invoice proyek harus ditujukan ke customer proyek tersebut.
     *
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $projectId = $this->input('project_id');
            if ($projectId === null || $validator->errors()->hasAny(['project_id', 'customer_id'])) {
                return;
            }

            $project = Project::query()->find($projectId);
            if ($project && $project->customer_id !== (int) $this->input('customer_id')) {
                $validator->errors()->add('project_id', 'Proyek ini milik customer lain.');
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => 'Tambahkan minimal satu item tagihan.',
            'items.min' => 'Tambahkan minimal satu item tagihan.',
            'items.*.description.required' => 'Isi uraian tagihan.',
            'items.*.quantity.gt' => 'Jumlah harus lebih dari 0.',
            'due_date.after_or_equal' => 'Jatuh tempo harus sama atau setelah tanggal invoice.',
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
