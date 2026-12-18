<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Enums\DiscountType;
use App\Enums\InvoiceStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Tagihan ke customer. Hanya draf yang bisa diubah; koreksi setelah terbit = batalkan lalu buat ulang.
 * Satu proyek boleh punya beberapa invoice (termin).
 *
 * @property int $id
 * @property string $invoice_number
 * @property int $customer_id
 * @property int|null $project_id
 * @property string $title
 * @property Carbon $invoice_date
 * @property Carbon|null $due_date
 * @property InvoiceStatus $status
 * @property string $subtotal
 * @property DiscountType $discount_type
 * @property string $discount_value
 * @property string $discount_amount
 * @property string|null $tax_rate
 * @property string $tax_amount
 * @property string $total
 * @property string $paid_amount
 * @property string|null $notes
 * @property string|null $terms
 * @property Carbon|null $issued_at
 * @property Carbon|null $paid_at
 * @property Carbon|null $cancelled_at
 * @property string|null $cancel_reason
 * @property Carbon $created_at
 * @property-read Customer $customer
 * @property-read Project|null $project
 */
#[Fillable(['invoice_number', 'customer_id', 'project_id', 'title', 'invoice_date', 'due_date', 'status', 'subtotal', 'discount_type', 'discount_value', 'discount_amount', 'tax_rate', 'tax_amount', 'total', 'notes', 'terms', 'created_by'])]
class Invoice extends Model
{
    use Auditable, BelongsToTenant, SoftDeletes;

    protected $attributes = ['status' => 'draft', 'discount_type' => 'amount', 'paid_amount' => 0];

    protected function casts(): array
    {
        return [
            'status' => InvoiceStatus::class,
            'discount_type' => DiscountType::class,
            'invoice_date' => 'date',
            'due_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'total' => 'decimal:2',
            'paid_amount' => 'decimal:2',
            'issued_at' => 'datetime',
            'paid_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /** Sisa tagihan. */
    public function balance(): string
    {
        return bcsub((string) $this->total, (string) $this->paid_amount, 2);
    }

    public function isOverdue(): bool
    {
        return $this->status->isPayable()
            && $this->due_date !== null
            && $this->due_date->endOfDay()->isPast();
    }

    /**
     * Status untuk tampilan: draft, issued, overdue, partial, paid, cancelled.
     */
    public function displayStatus(): string
    {
        return $this->isOverdue() ? 'overdue' : $this->status->value;
    }

    /**
     * Hitung ulang total terbayar dan status dari pembayaran yang tidak dihapus.
     * Dipanggil di dalam transaksi setelah pembayaran ditambah atau dihapus.
     */
    public function syncPayments(): void
    {
        $paid = (string) $this->payments()->sum('amount');
        $paid = bcadd($paid, '0', 2);

        $status = match (true) {
            bccomp($paid, '0', 2) <= 0 => InvoiceStatus::Issued,
            bccomp($paid, (string) $this->total, 2) >= 0 => InvoiceStatus::Paid,
            default => InvoiceStatus::Partial,
        };

        $this->forceFill([
            'paid_amount' => $paid,
            'status' => $status,
            'paid_at' => $status === InvoiceStatus::Paid ? ($this->paid_at ?? now()) : null,
        ])->save();
    }

    /**
     * @return BelongsTo<Customer, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withTrashed();
    }

    /**
     * @return HasMany<InvoiceItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(InvoiceItem::class)->orderBy('sort_order');
    }

    /**
     * @return HasMany<Payment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
