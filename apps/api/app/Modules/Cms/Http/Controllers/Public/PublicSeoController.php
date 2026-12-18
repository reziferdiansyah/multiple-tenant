<?php

namespace App\Modules\Cms\Http\Controllers\Public;

use App\Core\Seo\SeoResolver;
use App\Http\Controllers\Controller;
use App\Models\SeoMetadata;
use Illuminate\Http\JsonResponse;

/**
 * SEO final untuk website: global (layout) dan per halaman statis.
 */
class PublicSeoController extends Controller
{
    public function __construct(private readonly SeoResolver $seo) {}

    public function settings(): JsonResponse
    {
        $settings = $this->seo->settings();

        return response()->json([
            'data' => [
                'site_name' => $this->seo->siteName(),
                'title_separator' => $settings->title_separator,
                'default' => $this->seo->resolve(null, ['path' => '/']),
                'organization' => [
                    'name' => $settings->organization_name ?: $this->seo->siteName(),
                    'logo' => $this->seo->image($settings->organizationLogo),
                    'same_as' => array_values($settings->social_profiles ?? []),
                ],
            ],
        ]);
    }

    public function page(string $pageKey): JsonResponse
    {
        $page = config("seo.pages.{$pageKey}");
        abort_if($page === null, 404, 'Halaman tidak dikenal.');

        $seo = SeoMetadata::query()->with(['ogImage', 'twitterImage'])->where('page_key', $pageKey)->first();

        return response()->json([
            'data' => [
                'key' => $pageKey,
                'path' => $page['path'],
                'seo' => $this->seo->resolve($seo, [
                    'title' => $pageKey === 'home' ? null : $page['name'],
                    'path' => $page['path'],
                    'schema_type' => $pageKey === 'home' ? 'Organization' : 'WebPage',
                ]),
            ],
        ]);
    }
}
