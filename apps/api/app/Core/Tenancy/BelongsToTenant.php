<?php

namespace App\Core\Tenancy;

use App\Models\Tenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Wajib dipakai oleh setiap model milik tenant.
 *
 * - Query otomatis difilter ke tenant aktif (gagal jika tenant context kosong).
 * - tenant_id otomatis diisi dari tenant context saat create.
 *
 * Akses lintas tenant (khusus Super Admin) harus eksplisit:
 * Model::withoutGlobalScope(TenantScope::class).
 *
 * @mixin Model
 */
trait BelongsToTenant
{
    public static function bootBelongsToTenant(): void
    {
        static::addGlobalScope(new TenantScope);

        static::creating(function (Model $model): void {
            if (empty($model->getAttribute('tenant_id'))) {
                $model->setAttribute('tenant_id', app(TenantContext::class)->id());
            }
        });
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
