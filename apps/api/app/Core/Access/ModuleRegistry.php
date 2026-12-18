<?php

namespace App\Core\Access;

use App\Models\Module;
use App\Models\Permission;
use App\Models\Tenant;
use App\Models\TenantModule;
use Illuminate\Support\Facades\DB;

/**
 * Menyinkronkan config/modules.php ke tabel modules dan permissions.
 */
class ModuleRegistry
{
    /**
     * @return array<string, array{name: string, description?: string, icon?: string, sort_order?: int, is_core?: bool, permissions: array<string, string>}>
     */
    public function definitions(): array
    {
        return config('modules', []);
    }

    public function sync(): void
    {
        DB::transaction(function (): void {
            $permissionSlugs = [];

            foreach ($this->definitions() as $slug => $definition) {
                $module = Module::updateOrCreate(['slug' => $slug], [
                    'name' => $definition['name'],
                    'description' => $definition['description'] ?? null,
                    'icon' => $definition['icon'] ?? null,
                    'sort_order' => $definition['sort_order'] ?? 0,
                    'is_core' => $definition['is_core'] ?? false,
                ]);

                foreach ($definition['permissions'] as $permissionSlug => $name) {
                    Permission::updateOrCreate(['slug' => $permissionSlug], [
                        'module_id' => $module->id,
                        'name' => $name,
                    ]);
                    $permissionSlugs[] = $permissionSlug;
                }
            }

            Permission::query()->whereNotIn('slug', $permissionSlugs)->delete();
            Module::query()->whereNotIn('slug', array_keys($this->definitions()))->delete();

            $this->enableCoreModulesForAllTenants();
        });
    }

    /**
     * Modul inti baru otomatis aktif untuk tenant yang sudah ada.
     */
    private function enableCoreModulesForAllTenants(): void
    {
        foreach (Module::query()->where('is_core', true)->pluck('id') as $moduleId) {
            $tenantIds = Tenant::query()
                ->whereDoesntHave('modules', fn ($query) => $query->where('modules.id', $moduleId))
                ->pluck('id');

            foreach ($tenantIds as $tenantId) {
                TenantModule::query()->create([
                    'tenant_id' => $tenantId,
                    'module_id' => $moduleId,
                    'is_enabled' => true,
                    'enabled_at' => now(),
                ]);
            }

            TenantModule::query()->where('module_id', $moduleId)->where('is_enabled', false)
                ->update(['is_enabled' => true, 'enabled_at' => now()]);
        }
    }
}
