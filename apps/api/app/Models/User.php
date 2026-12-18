<?php

namespace App\Models;

use App\Enums\MembershipStatus;
use App\Enums\UserStatus;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property bool $is_super_admin
 * @property UserStatus $status
 * @property Carbon|null $last_login_at
 *
 * Akun login Backoffice (Super Admin, Tenant Owner, Staff).
 * Customer milik tenant tidak disimpan di sini.
 *
 * `is_super_admin` sengaja tidak mass-assignable; set dengan forceFill.
 */
#[Fillable(['name', 'email', 'password', 'status'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /** Default sesuai kolom database, agar tersedia sebelum model di-refresh. */
    protected $attributes = [
        'status' => 'active',
        'is_super_admin' => false,
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_super_admin' => 'boolean',
            'status' => UserStatus::class,
        ];
    }

    /**
     * @return HasMany<TenantUser, $this>
     */
    public function memberships(): HasMany
    {
        return $this->hasMany(TenantUser::class);
    }

    public function isActive(): bool
    {
        return $this->status === UserStatus::Active;
    }

    public function membershipFor(Tenant $tenant): ?TenantUser
    {
        return $this->memberships()
            ->where('tenant_id', $tenant->id)
            ->where('status', MembershipStatus::Active)
            ->first();
    }
}
