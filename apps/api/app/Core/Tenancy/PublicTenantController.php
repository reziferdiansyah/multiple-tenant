<?php

namespace App\Core\Tenancy;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

/**
 * GET /api/v1/public/tenant — identitas tenant pemilik API key.
 * Dipakai website tenant untuk memverifikasi konfigurasi API key.
 */
class PublicTenantController extends Controller
{
    public function __invoke(TenantContext $context): JsonResponse
    {
        $tenant = $context->get();
        $primaryDomain = $tenant->domains()->where('is_primary', true)->value('domain');

        return response()->json([
            'data' => [
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'primary_domain' => $primaryDomain,
            ],
        ]);
    }
}
