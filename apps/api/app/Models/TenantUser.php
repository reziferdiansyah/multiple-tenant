<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\TenantScope;
use App\Enums\MembershipStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $tenant_id
 * @property int $user_id
 * @property MembershipStatus $status
 * @property Carbon|null $joined_at
 *
 * Keanggotaan user pada tenant. Tidak memakai BelongsToTenant karena tabel ini
 * justru dipakai untuk menentukan tenant context; selalu filter tenant_id eksplisit.
 */
#[Fillable(['tenant_id', 'user_id', 'status', 'joined_at'])]
class TenantUser extends Model
{
    use Auditable;

    protected $attributes = [
        'status' => 'active',
    ];

    protected function casts(): array
    {
        return [
            'status' => MembershipStatus::class,
            'joined_at' => 'datetime',
        ];
    }

    public function isActive(): bool
    {
        return $this->status === MembershipStatus::Active;
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Role keanggotaan ini. Tidak bergantung pada tenant context karena
     * role selalu milik tenant yang sama dengan keanggotaannya.
     *
     * @return BelongsToMany<Role, $this>
     */
    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'tenant_user_roles')
            ->withoutGlobalScope(TenantScope::class);
    }
}
