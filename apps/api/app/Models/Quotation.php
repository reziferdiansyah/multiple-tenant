<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Enums\DiscountType;
use App\Enums\QuotationStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Penawaran harga. Hanya draft yang bisa diubah; perubahan setelah dikirim lewat duplikat.
 *
 * @property int $id
 * @property string $quotation_number
 * @property int $customer_id
 * @property string $title
 * @property Carbon $quotation_date
 * @property Carbon|null $valid_until
 * @property QuotationStatus $status
 * @property string $subtotal
 * @property DiscountType $discount_type
 * @property string $discount_value
 * @property string $discount_amount
 * @property string|null $tax_rate
 * @property string $tax_amount
 * @property string $total
 * @property string|null $notes
 * @property string|null $terms
 * @property Carbon|null $sent_at
 * @property Carbon|null $approved_at
 * @property Carbon|null $rejected_at
 * @property Carbon $created_at
 * @property-read Customer $customer
 * @property-read Project|null $project
 */
#[Fillable(['quotation_number', 'customer_id', 'title', 'quotation_date', 'valid_until', 'status', 'subtotal', 'discount_type', 'discount_value', 'discount_amount', 'tax_rate', 'tax_amount', 'total', 'notes', 'terms', 'created_by'])]
class Quotation extends Model
{
    use Auditable, BelongsToTenant, SoftDeletes;

    protected $attributes = ['status' => 'draft', 'discount_type' => 'amount'];

    protected function casts(): array
    {
        return [
            'status' => QuotationStatus::class,
            'discount_type' => DiscountType::class,
            'quotation_date' => 'date',
            'valid_until' => 'date',
            'subtotal' => 'decimal:2',
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'total' => 'decimal:2',
            'sent_at' => 'datetime',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
        ];
    }

    public function isExpired(): bool
    {
        return $this->status === QuotationStatus::Sent
            && $this->valid_until !== null
            && $this->valid_until->endOfDay()->isPast();
    }

    /**
     * Status untuk tampilan: draft, sent, expired, approved, rejected.
     */
    public function displayStatus(): string
    {
        return $this->isExpired() ? 'expired' : $this->status->value;
    }

    /**
     * @return BelongsTo<Customer, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    /**
     * @return HasMany<QuotationItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(QuotationItem::class)->orderBy('sort_order')->orderBy('id');
    }

    /**
     * @return HasOne<Project, $this>
     */
    public function project(): HasOne
    {
        return $this->hasOne(Project::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
