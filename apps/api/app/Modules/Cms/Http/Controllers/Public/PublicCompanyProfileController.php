<?php

namespace App\Modules\Cms\Http\Controllers\Public;

use App\Core\Seo\SeoResolver;
use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use Illuminate\Http\JsonResponse;

/**
 * GET /api/v1/public/company-profile
 */
class PublicCompanyProfileController extends Controller
{
    public function __invoke(TenantContext $context, SeoResolver $seo): JsonResponse
    {
        $profile = CompanyProfile::query()->with(['logo', 'favicon'])->first();

        return response()->json([
            'data' => [
                'company_name' => $profile->company_name ?? $context->get()->name,
                'tagline' => $profile?->tagline,
                'description' => $profile?->description,
                'logo' => $seo->image($profile?->logo),
                'favicon' => $seo->image($profile?->favicon),
                'phone' => $profile?->phone,
                'email' => $profile?->email,
                'whatsapp' => $profile?->whatsapp,
                'whatsapp_url' => $profile?->whatsapp ? 'https://wa.me/'.$this->normalizePhone($profile->whatsapp) : null,
                'address' => $profile?->address,
                'social_links' => (object) ($profile->social_links ?? []),
                'operating_hours' => (object) ($profile->operating_hours ?? []),
                'google_maps_url' => $profile?->google_maps_url,
                'latitude' => $profile?->latitude,
                'longitude' => $profile?->longitude,
                'legal_info' => (object) ($profile->legal_info ?? []),
            ],
        ]);
    }

    /**
     * 0812-3456 7890 menjadi 6281234567890 (format wa.me).
     */
    private function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        return str_starts_with($digits, '0') ? '62'.substr($digits, 1) : $digits;
    }
}
