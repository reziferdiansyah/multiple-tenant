<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Enums\TenantStatus;
use Database\Factories\TenantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Perusahaan pengguna platform (contoh: Emod Bor).
 *
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property string|null $business_type
 * @property TenantStatus $status
 * @property string $timezone
 * @property string $currency
 * @property Carbon|null $created_at
 */
#[Fillable(['name', 'slug', 'business_type', 'status', 'timezone', 'currency'])]
class Tenant extends Model
{
    /** @use HasFactory<TenantFactory> */
    use Auditable, HasFactory;

    protected $attributes = [
        'status' => 'active',
        'timezone' => 'Asia/Jakarta',
        'currency' => 'IDR',
    ];

    protected function casts(): array
    {
        return [
            'status' => TenantStatus::class,
        ];
    }

    public function isActive(): bool
    {
        return $this->status === TenantStatus::Active;
    }

    /**
     * @return HasMany<TenantDomain, $this>
     */
    public function domains(): HasMany
    {
        return $this->hasMany(TenantDomain::class);
    }

    /**
     * @return HasMany<TenantUser, $this>
     */
    public function memberships(): HasMany
    {
        return $this->hasMany(TenantUser::class);
    }

    /**
     * @return HasMany<TenantApiKey, $this>
     */
    public function apiKeys(): HasMany
    {
        return $this->hasMany(TenantApiKey::class);
    }

    /**
     * @return BelongsToMany<Module, $this, TenantModule>
     */
    public function modules(): BelongsToMany
    {
        return $this->belongsToMany(Module::class, 'tenant_modules')
            ->using(TenantModule::class)
            ->withPivot(['is_enabled', 'enabled_at'])
            ->withTimestamps();
    }

    /**
     * Apakah modul (slug) aktif untuk tenant ini.
     */
    /**
     * @return HasMany<TenantSetting, $this>
     */
    public function settings(): HasMany
    {
        return $this->hasMany(TenantSetting::class);
    }

    public function hasModule(string $slug): bool
    {
        return TenantModule::query()
            ->where('tenant_id', $this->id)
            ->where('is_enabled', true)
            ->whereIn('module_id', Module::query()->select('id')->where('slug', $slug))
            ->exists();
    }
}
