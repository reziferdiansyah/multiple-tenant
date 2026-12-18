<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pengaturan teknis per tenant (key-value). Dikelola Super Admin, jadi tidak memakai
 * BelongsToTenant; selalu di-query lewat relasi Tenant::settings().
 *
 * @property int $tenant_id
 * @property string $setting_key
 * @property array<string, mixed>|null $setting_value
 */
#[Fillable(['setting_key', 'setting_value'])]
class TenantSetting extends Model
{
    protected function casts(): array
    {
        return ['setting_value' => 'array'];
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
