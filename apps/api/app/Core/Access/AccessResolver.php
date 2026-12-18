<?php

namespace App\Core\Access;

use App\Models\Module;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\TenantModule;
use App\Models\User;

/**
 * Menghitung TenantAccess untuk user + tenant. Hasil di-memo per request
 * (didaftarkan sebagai scoped singleton).
 */
class AccessResolver
{
    /** @var array<string, TenantAccess> */
    private array $resolved = [];

    public function for(User $user, Tenant $tenant): TenantAccess
    {
        return $this->resolved["{$user->id}:{$tenant->id}"] ??= $this->resolve($user, $tenant);
    }

    public function flush(): void
    {
        $this->resolved = [];
    }

    private function resolve(User $user, Tenant $tenant): TenantAccess
    {
        $enabledModuleIds = TenantModule::query()
            ->where('tenant_id', $tenant->id)
            ->where('is_enabled', true)
            ->pluck('module_id');

        $modules = Module::query()
            ->whereIn('id', $enabledModuleIds)
            ->orderBy('sort_order')
            ->get(['id', 'name', 'slug', 'icon', 'sort_order', 'is_core']);

        $membership = $user->membershipFor($tenant);
        $roles = $membership?->roles()->get(['roles.id', 'roles.slug', 'roles.name']) ?? collect();
        $isOwner = $roles->contains(fn (Role $role) => $role->isOwner());

        $permissions = Permission::query()->whereIn('module_id', $enabledModuleIds);

        if (! $user->is_super_admin && ! $isOwner) {
            $permissions->whereHas('roles', fn ($query) => $query->whereIn('roles.id', $roles->pluck('id')));
        }

        return new TenantAccess(
            modules: $modules,
            permissions: $permissions->orderBy('slug')->pluck('slug')->all(),
            roles: $roles->pluck('slug')->all(),
        );
    }
}
