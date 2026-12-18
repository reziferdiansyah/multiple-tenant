<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Enums\ContactChannel;
use App\Enums\CustomerStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Calon customer (lead/prospect) dan customer usaha. Tidak pernah login.
 *
 * @property int $id
 * @property string $customer_number
 * @property string $name
 * @property string|null $company_name
 * @property string|null $phone
 * @property string|null $whatsapp
 * @property string|null $email
 * @property string|null $address
 * @property CustomerStatus $status
 * @property int|null $lead_source_id
 * @property string|null $lead_source_detail
 * @property ContactChannel|null $contact_channel
 * @property string|null $notes
 * @property Carbon|null $converted_at
 * @property Carbon $created_at
 */
#[Fillable(['customer_number', 'name', 'company_name', 'phone', 'whatsapp', 'email', 'address', 'status', 'lead_source_id', 'lead_source_detail', 'contact_channel', 'notes', 'created_by'])]
class Customer extends Model
{
    use Auditable, BelongsToTenant, SoftDeletes;

    protected $attributes = ['status' => 'lead'];

    protected function casts(): array
    {
        return [
            'status' => CustomerStatus::class,
            'contact_channel' => ContactChannel::class,
            'converted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Pertama kali menjadi customer: catat waktu konversi (dipakai laporan lead source).
        static::saving(function (Customer $customer): void {
            if ($customer->status === CustomerStatus::Customer && $customer->converted_at === null) {
                $customer->converted_at = now();
            }
        });
    }

    /**
     * @return BelongsTo<LeadSource, $this>
     */
    public function leadSource(): BelongsTo
    {
        return $this->belongsTo(LeadSource::class);
    }

    /**
     * @return HasMany<Quotation, $this>
     */
    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class);
    }

    /**
     * @return HasMany<Project, $this>
     */
    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }
}
