<?php

namespace App\Core\Seo;

use App\Core\Tenancy\TenantContext;
use App\Models\Article;
use App\Models\Portfolio;
use App\Models\SeoMetadata;
use App\Models\Service;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

/**
 * Daftar URL website tenant untuk sitemap: halaman statis milik modul yang aktif
 * dan konten yang sudah tayang. Halaman bertanda noindex tidak dimasukkan.
 */
class SitemapBuilder
{
    /** Halaman statis yang hanya ada jika modulnya aktif. */
    private const PAGE_MODULES = [
        'services.index' => 'services',
        'portfolio.index' => 'portfolio',
        'articles.index' => 'articles',
    ];

    public function __construct(
        private readonly TenantContext $context,
        private readonly SeoResolver $seo,
    ) {}

    /**
     * @return list<array{path: string, loc: string|null, lastmod: string|null, type: string}>
     */
    public function entries(): array
    {
        $tenant = $this->context->get();
        $settings = $this->seo->settings();
        $base = $settings->canonical_base_url ? rtrim($settings->canonical_base_url, '/') : null;
        $hidden = fn (?string $robots) => str_starts_with((string) ($robots ?: $settings->default_robots), 'noindex');

        $entries = [];
        $add = function (string $path, ?CarbonInterface $lastmod, string $type) use (&$entries, $base): void {
            $entries[] = [
                'path' => $path,
                'loc' => $base ? $base.$path : null,
                'lastmod' => $lastmod?->toDateString(),
                'type' => $type,
            ];
        };

        $pageSeo = SeoMetadata::query()->whereNotNull('page_key')->get()->keyBy('page_key');
        foreach (config('seo.pages') as $key => $page) {
            $module = self::PAGE_MODULES[$key] ?? null;
            if (($module && ! $tenant->hasModule($module)) || $hidden($pageSeo->get($key)?->robots)) {
                continue;
            }
            $add($page['path'], $pageSeo->get($key)?->updated_at, 'page');
        }

        $collections = [
            'service' => ['services', Service::query()->published()],
            'portfolio' => ['portfolio', Portfolio::query()->published()],
            'article' => ['articles', Article::query()->live()],
        ];

        foreach ($collections as $type => [$module, $query]) {
            if (! $tenant->hasModule($module)) {
                continue;
            }

            foreach ($query->with('seo')->orderBy('id')->get() as $item) {
                if (! $hidden($item->seo?->robots)) {
                    $add($item->seoPath(), $this->lastModified($item), $type);
                }
            }
        }

        return $entries;
    }

    private function lastModified(Model $item): ?CarbonInterface
    {
        $updated = $item->getAttribute('updated_at');

        return $updated instanceof CarbonInterface ? $updated : null;
    }
}
