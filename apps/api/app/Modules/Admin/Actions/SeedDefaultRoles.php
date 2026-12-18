<?php

namespace App\Modules\Admin\Actions;

use App\Core\Tenancy\TenantContext;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Tenant;

/**
 * Membuat role bawaan (config/roles.php) untuk tenant baru.
 */
class SeedDefaultRoles
{
    public function __construct(private readonly TenantContext $context) {}

    public function handle(Tenant $tenant): void
    {
        $this->context->run($tenant, function (): void {
            foreach (config('roles') as $slug => $definition) {
                $role = Role::firstOrCreate(['slug' => $slug], [
                    'name' => $definition['name'],
                    'is_system' => true,
                ]);

                // Owner tidak memakai role_permissions: aksesnya dihitung dari modul aktif.
                if ($slug === Role::OWNER) {
                    continue;
                }

                $permissionIds = Permission::query()->whereIn('slug', $definition['permissions'])->pluck('id');
                $role->permissions()->syncWithoutDetaching($permissionIds);
            }
        });
    }
}
