<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Role per tenant. Role `owner` (is_system) selalu memiliki semua permission
 * dari modul yang aktif, sehingga tidak perlu disinkronkan saat modul baru ditambah.
 */
#[Fillable(['name', 'slug', 'is_system'])]
class Role extends Model
{
    use Auditable, BelongsToTenant;

    public const OWNER = 'owner';

    protected $attributes = [
        'is_system' => false,
    ];

    protected function casts(): array
    {
        return [
            'is_system' => 'boolean',
        ];
    }

    public function isOwner(): bool
    {
        return $this->slug === self::OWNER;
    }

    /**
     * @return BelongsToMany<Permission, $this>
     */
    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'role_permissions');
    }

    /**
     * @return BelongsToMany<TenantUser, $this>
     */
    public function memberships(): BelongsToMany
    {
        return $this->belongsToMany(TenantUser::class, 'tenant_user_roles');
    }
}
