<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Seo\SeoRules;
use App\Core\Seo\SitemapBuilder;
use App\Http\Controllers\Controller;
use App\Models\SeoMetadata;
use App\Models\SeoSetting;
use App\Modules\Cms\Http\Requests\SeoPageRequest;
use App\Modules\Cms\Http\Requests\SeoSettingRequest;
use App\Modules\Cms\Http\Resources\SeoMetadataResource;
use App\Modules\Cms\Http\Resources\SeoSettingResource;
use Illuminate\Http\JsonResponse;

/**
 * SEO global dan SEO halaman statis (page_key dari config/seo.php).
 */
class SeoController extends Controller
{
    public function settings(): SeoSettingResource
    {
        return new SeoSettingResource(SeoSetting::query()->with(['defaultOgImage', 'organizationLogo'])->firstOrNew());
    }

    public function updateSettings(SeoSettingRequest $request): SeoSettingResource
    {
        $data = $request->validated();
        $data['social_profiles'] = array_filter($data['social_profiles'] ?? [], fn ($value) => filled($value));

        $settings = SeoSetting::query()->firstOrNew();
        $settings->fill($data)->save();

        return $this->settings();
    }

    /**
     * Daftar URL yang akan dikirim ke Google (pratinjau sitemap di Backoffice).
     */
    public function sitemap(SitemapBuilder $sitemap): JsonResponse
    {
        return response()->json(['data' => $sitemap->entries()]);
    }

    public function pages(): JsonResponse
    {
        $custom = SeoMetadata::query()->whereNotNull('page_key')->get()->keyBy('page_key');

        return response()->json([
            'data' => collect($this->pagesConfig())->map(fn (array $page, string $key) => [
                'key' => $key,
                'name' => $page['name'],
                'path' => $page['path'],
                'is_customized' => $custom->has($key),
                'meta_title' => $custom->get($key)?->meta_title,
            ])->values(),
        ]);
    }

    public function page(string $pageKey): JsonResponse
    {
        $page = $this->pageConfig($pageKey);
        $seo = SeoMetadata::query()->with(['ogImage', 'twitterImage'])->where('page_key', $pageKey)->first();

        return response()->json([
            'data' => [
                'key' => $pageKey,
                'name' => $page['name'],
                'path' => $page['path'],
                'seo' => $seo ? new SeoMetadataResource($seo) : null,
            ],
        ]);
    }

    public function updatePage(SeoPageRequest $request, string $pageKey): JsonResponse
    {
        $this->pageConfig($pageKey);

        SeoMetadata::query()->updateOrCreate(['page_key' => $pageKey], SeoRules::normalize($request->validated()));

        return $this->page($pageKey);
    }

    /**
     * @return array<string, array{name: string, path: string}>
     */
    private function pagesConfig(): array
    {
        return config('seo.pages', []);
    }

    /**
     * @return array{name: string, path: string}
     */
    private function pageConfig(string $pageKey): array
    {
        $page = config("seo.pages.{$pageKey}");
        abort_if($page === null, 404, 'Halaman tidak dikenal.');

        return $page;
    }
}
