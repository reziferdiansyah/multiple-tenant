<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Pembayaran invoice (uang masuk). Total pembayaran tidak boleh melebihi total invoice.
 *
 * @property int $id
 * @property string $payment_number
 * @property int $invoice_id
 * @property Carbon $payment_date
 * @property string $amount
 * @property PaymentMethod $method
 * @property int $cash_account_id
 * @property int $income_account_id
 * @property string|null $reference
 * @property int|null $proof_media_id
 * @property string|null $notes
 * @property Carbon $created_at
 * @property-read Invoice $invoice
 * @property-read Account $cashAccount
 * @property-read Account $incomeAccount
 * @property-read Media|null $proof
 */
#[Fillable(['payment_number', 'invoice_id', 'payment_date', 'amount', 'method', 'cash_account_id', 'income_account_id', 'reference', 'proof_media_id', 'notes', 'created_by'])]
class Payment extends Model
{
    use Auditable, BelongsToTenant, SoftDeletes;

    protected function casts(): array
    {
        return [
            'method' => PaymentMethod::class,
            'payment_date' => 'date',
            'amount' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Invoice, $this>
     */
    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class)->withTrashed();
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function cashAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'cash_account_id');
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function incomeAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'income_account_id');
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function proof(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'proof_media_id');
    }
}
