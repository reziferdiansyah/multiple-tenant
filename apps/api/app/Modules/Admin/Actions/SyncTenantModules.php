<?php

namespace App\Modules\Admin\Actions;

use App\Core\Audit\AuditLogger;
use App\Models\Module;
use App\Models\Tenant;
use App\Models\TenantModule;
use Illuminate\Support\Facades\DB;

/**
 * Mengatur modul aktif tenant. Modul inti (is_core) selalu aktif.
 */
class SyncTenantModules
{
    public function __construct(private readonly AuditLogger $audit) {}

    /**
     * @param  list<string>  $enabledSlugs
     */
    public function handle(Tenant $tenant, array $enabledSlugs): void
    {
        DB::transaction(function () use ($tenant, $enabledSlugs): void {
            $existing = TenantModule::query()->where('tenant_id', $tenant->id)->get()->keyBy('module_id');
            $before = $this->enabledSlugs($tenant);

            foreach (Module::all() as $module) {
                $enabled = $module->is_core || in_array($module->slug, $enabledSlugs, true);
                $row = $existing->get($module->id);

                if ($row === null) {
                    TenantModule::query()->create([
                        'tenant_id' => $tenant->id,
                        'module_id' => $module->id,
                        'is_enabled' => $enabled,
                        'enabled_at' => $enabled ? now() : null,
                    ]);
                } elseif ($row->is_enabled !== $enabled) {
                    $row->forceFill(['is_enabled' => $enabled, 'enabled_at' => $enabled ? now() : null])->save();
                }
            }

            $after = $this->enabledSlugs($tenant);

            if ($before !== $after) {
                $this->audit->log('modules.synced', $tenant, ['modules' => $before], ['modules' => $after]);
            }
        });
    }

    /**
     * @return list<string>
     */
    private function enabledSlugs(Tenant $tenant): array
    {
        return Module::query()
            ->whereIn('id', TenantModule::query()->where('tenant_id', $tenant->id)->where('is_enabled', true)->select('module_id'))
            ->orderBy('slug')
            ->pluck('slug')
            ->all();
    }
}
