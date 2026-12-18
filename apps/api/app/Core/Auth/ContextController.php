<?php

namespace App\Core\Auth;

use App\Core\Access\AccessResolver;
use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Konteks tenant aktif untuk Backoffice: modul aktif dan permission efektif.
 * Backoffice membangun sidebar dari respons ini tanpa logika akses ganda.
 */
class ContextController extends Controller
{
    public function __invoke(Request $request, TenantContext $context, AccessResolver $resolver): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenant = $context->get();
        $access = $resolver->for($user, $tenant);

        return response()->json([
            'data' => [
                'tenant' => [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'slug' => $tenant->slug,
                    'status' => $tenant->status->value,
                    'timezone' => $tenant->timezone,
                    'currency' => $tenant->currency,
                ],
                'modules' => $access->modules->map(fn (Module $module) => [
                    'slug' => $module->slug,
                    'name' => $module->name,
                    'icon' => $module->icon,
                ])->values(),
                'permissions' => $access->permissions,
                'roles' => $access->roles,
            ],
        ]);
    }
}
