<?php

namespace App\Modules\Finance\Http\Requests;

use App\Core\Media\MediaStorage;
use App\Core\Tenancy\TenantRules;
use App\Enums\AccountType;
use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Catat pembayaran invoice (multipart bila ada bukti bayar).
 */
class PaymentRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'invoice_id' => ['required', 'integer', TenantRules::exists('invoices')],
            'payment_date' => ['required', 'date', 'before_or_equal:today'],
            'amount' => ['required', 'numeric', 'gt:0', 'max:9999999999999'],
            'method' => ['required', Rule::enum(PaymentMethod::class)],
            'cash_account_id' => ['required', 'integer', TenantRules::account(AccountType::Cash)],
            'income_account_id' => ['required', 'integer', TenantRules::account(AccountType::Income)],
            'reference' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.MediaStorage::MAX_KILOBYTES],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'amount.gt' => 'Jumlah pembayaran harus lebih dari 0.',
            'payment_date.before_or_equal' => 'Tanggal pembayaran tidak boleh di masa depan.',
            'cash_account_id.exists' => 'Pilih akun kas atau bank.',
            'income_account_id.exists' => 'Pilih akun pendapatan.',
            'proof.mimes' => 'Bukti bayar harus berupa foto (JPG, PNG, WEBP) atau PDF.',
            'proof.max' => 'Ukuran bukti bayar maksimal 10 MB.',
        ];
    }
}
