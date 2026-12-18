<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Domain website tenant. Dipakai untuk CORS, canonical, dan sitemap,
 * bukan untuk resolusi tenant di public API (lihat ResolvePublicTenant).
 */
#[Fillable(['domain', 'is_primary', 'status'])]
class TenantDomain extends Model
{
    use Auditable;

    protected $attributes = [
        'is_primary' => false,
        'status' => 'active',
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
