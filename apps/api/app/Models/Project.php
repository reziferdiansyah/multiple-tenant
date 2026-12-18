<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Enums\ProjectStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Proyek pekerjaan (tabel business_projects, beda dari portofolio website).
 *
 * @property int $id
 * @property string $project_number
 * @property int $customer_id
 * @property int|null $quotation_id
 * @property string $name
 * @property string|null $description
 * @property string|null $location
 * @property Carbon|null $start_date
 * @property Carbon|null $target_end_date
 * @property Carbon|null $actual_end_date
 * @property ProjectStatus $status
 * @property string $contract_value
 * @property string|null $notes
 * @property Carbon $created_at
 * @property-read Customer $customer
 * @property-read Quotation|null $quotation
 */
#[Table('business_projects')]
#[Fillable(['project_number', 'customer_id', 'quotation_id', 'name', 'description', 'location', 'start_date', 'target_end_date', 'actual_end_date', 'status', 'contract_value', 'notes', 'created_by'])]
class Project extends Model
{
    use Auditable, BelongsToTenant, SoftDeletes;

    protected $attributes = ['status' => 'draft', 'contract_value' => 0];

    protected function casts(): array
    {
        return [
            'status' => ProjectStatus::class,
            'start_date' => 'date',
            'target_end_date' => 'date',
            'actual_end_date' => 'date',
            'contract_value' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Customer, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    /**
     * @return BelongsTo<Quotation, $this>
     */
    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class);
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    /**
     * @return HasMany<Expense, $this>
     */
    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class);
    }
}
