<?php

namespace App\Core\Access;

use App\Models\Module;
use Illuminate\Support\Collection;

/**
 * Hak akses user pada satu tenant: modul aktif dan permission efektif
 * (permission dari role, dibatasi pada modul yang aktif).
 */
final readonly class TenantAccess
{
    /**
     * @param  Collection<int, Module>  $modules
     * @param  list<string>  $permissions
     * @param  list<string>  $roles
     */
    public function __construct(
        public Collection $modules,
        public array $permissions,
        public array $roles,
    ) {}

    public function can(string $permission): bool
    {
        return in_array($permission, $this->permissions, true);
    }

    public function hasModule(string $slug): bool
    {
        return $this->modules->contains('slug', $slug);
    }
}
