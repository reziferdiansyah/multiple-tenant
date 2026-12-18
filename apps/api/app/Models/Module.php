<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Modul dari module registry (config/modules.php). Global, dikelola developer.
 */
#[Fillable(['name', 'slug', 'description', 'icon', 'sort_order', 'is_core'])]
class Module extends Model
{
    protected function casts(): array
    {
        return [
            'is_core' => 'boolean',
        ];
    }

    /**
     * @return HasMany<Permission, $this>
     */
    public function permissions(): HasMany
    {
        return $this->hasMany(Permission::class);
    }
}
