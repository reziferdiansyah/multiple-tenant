<?php

namespace App\Core\Access;

use App\Models\Module;
use App\Models\Permission;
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
        });
    }
}
