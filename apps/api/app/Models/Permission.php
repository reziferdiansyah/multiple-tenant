<?php

namespace App\Models;

use App\Core\Tenancy\TenantScope;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Permission global, format `<resource>.<action>` (contoh: users.view).
 * Didefinisikan di config/modules.php, tidak dibuat oleh tenant.
 */
#[Fillable(['module_id', 'name', 'slug'])]
class Permission extends Model
{
    /**
     * @return BelongsTo<Module, $this>
     */
    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    /**
     * @return BelongsToMany<Role, $this>
     */
    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'role_permissions')
            ->withoutGlobalScope(TenantScope::class);
    }
}
