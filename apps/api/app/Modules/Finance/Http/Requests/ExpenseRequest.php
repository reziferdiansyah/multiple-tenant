<?php

namespace App\Modules\Finance\Http\Requests;

use App\Core\Media\MediaStorage;
use App\Core\Tenancy\TenantRules;
use App\Enums\AccountType;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Pengeluaran (multipart bila ada nota/lampiran).
 */
class ExpenseRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'expense_date' => ['required', 'date', 'before_or_equal:today'],
            'account_id' => ['required', 'integer', TenantRules::account(AccountType::Expense)],
            'cash_account_id' => ['required', 'integer', TenantRules::account(AccountType::Cash)],
            'project_id' => ['nullable', 'integer', TenantRules::exists('business_projects')],
            'amount' => ['required', 'numeric', 'gt:0', 'max:9999999999999'],
            'description' => ['required', 'string', 'max:255'],
            'paid_to' => ['nullable', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:'.MediaStorage::MAX_KILOBYTES],
            'remove_attachment' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'amount.gt' => 'Jumlah harus lebih dari 0.',
            'expense_date.before_or_equal' => 'Tanggal pengeluaran tidak boleh di masa depan.',
            'account_id.exists' => 'Pilih pos biaya.',
            'cash_account_id.exists' => 'Pilih akun kas atau bank.',
            'description.required' => 'Isi keterangan pengeluaran.',
            'attachment.mimes' => 'Lampiran harus berupa foto (JPG, PNG, WEBP) atau PDF.',
            'attachment.max' => 'Ukuran lampiran maksimal 10 MB.',
        ];
    }
}
