<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\Tenant;
use App\Models\TenantModule;
use App\Modules\Admin\Actions\SyncTenantModules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TenantModuleController extends Controller
{
    public function index(Tenant $tenant): JsonResponse
    {
        $enabled = TenantModule::query()
            ->where('tenant_id', $tenant->id)
            ->where('is_enabled', true)
            ->pluck('module_id')
            ->all();

        return response()->json([
            'data' => Module::query()->orderBy('sort_order')->get()->map(fn (Module $module) => [
                'slug' => $module->slug,
                'name' => $module->name,
                'description' => $module->description,
                'is_core' => $module->is_core,
                'is_enabled' => $module->is_core || in_array($module->id, $enabled, true),
            ]),
        ]);
    }

    public function update(Request $request, Tenant $tenant, SyncTenantModules $sync): JsonResponse
    {
        $data = $request->validate([
            'modules' => ['present', 'array'],
            'modules.*' => ['string', Rule::exists('modules', 'slug')],
        ]);

        $sync->handle($tenant, $data['modules']);

        return $this->index($tenant);
    }
}
