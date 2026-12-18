<?php

namespace App\Modules\Access\Http\Controllers;

use App\Core\Access\AccessResolver;
use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Permission yang dapat diberikan ke role, dikelompokkan per modul aktif.
 */
class PermissionController extends Controller
{
    public function __invoke(Request $request, TenantContext $context, AccessResolver $resolver): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $moduleIds = $resolver->for($user, $context->get())->modules->pluck('id');

        $modules = Module::query()
            ->whereIn('id', $moduleIds)
            ->with(['permissions' => fn ($query) => $query->orderBy('id')])
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'data' => $modules->map(fn (Module $module) => [
                'slug' => $module->slug,
                'name' => $module->name,
                'permissions' => $module->permissions->map(fn (Permission $permission) => [
                    'slug' => $permission->slug,
                    'name' => $permission->name,
                ])->values(),
            ])->values(),
        ]);
    }
}
