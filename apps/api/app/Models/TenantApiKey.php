<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $tenant_id
 * @property string $name
 * @property string $key_prefix
 * @property string $key_hash
 * @property Carbon|null $last_used_at
 * @property Carbon|null $revoked_at
 *
 * API key tenant untuk public API (dipakai server website tenant).
 * Hanya hash SHA-256 yang disimpan; plain key ditampilkan sekali saat dibuat.
 */
#[Fillable(['name', 'key_prefix', 'key_hash', 'last_used_at', 'revoked_at'])]
#[Hidden(['key_hash'])]
class TenantApiKey extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'last_used_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    public static function hash(string $plainKey): string
    {
        return hash('sha256', $plainKey);
    }

    public function isRevoked(): bool
    {
        return $this->revoked_at !== null;
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
