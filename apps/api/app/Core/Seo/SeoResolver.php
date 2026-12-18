<?php

namespace App\Core\Seo;

use App\Core\Tenancy\TenantContext;
use App\Models\Media;
use App\Models\SeoMetadata;
use App\Models\SeoSetting;

/**
 * Menghitung SEO final untuk website: SEO khusus konten/halaman, lalu data konten,
 * lalu SEO global. Website tenant selalu menerima objek seo yang lengkap.
 */
class SeoResolver
{
    private ?SeoSetting $settings = null;

    public function __construct(private readonly TenantContext $context) {}

    /**
     * @param  array{title?: string|null, description?: string|null, image?: Media|null, path?: string|null, schema_type?: string|null}  $fallback
     * @return array<string, mixed>
     */
    public function resolve(?SeoMetadata $seo, array $fallback = []): array
    {
        $settings = $this->settings();
        $siteName = $this->siteName();
        $separator = $settings->title_separator ?: '|';

        $title = $seo?->meta_title
            ?: (! empty($fallback['title'])
                ? trim($fallback['title'].($siteName ? " {$separator} {$siteName}" : ''))
                : ($settings->default_title ?: $siteName));

        $description = $seo?->meta_description ?: ($fallback['description'] ?? null) ?: $settings->default_description;

        $canonical = $seo?->canonical_url
            ?: ($settings->canonical_base_url && isset($fallback['path'])
                ? rtrim($settings->canonical_base_url, '/').$fallback['path']
                : null);

        $ogImage = $this->image($seo?->ogImage) ?? $this->image($fallback['image'] ?? null) ?? $this->image($settings->defaultOgImage);
        $ogTitle = $seo?->og_title ?: $title;
        $ogDescription = $seo?->og_description ?: $description;

        return [
            'title' => $title,
            'description' => $description,
            'canonical_url' => $canonical,
            'robots' => $seo?->robots ?: $settings->default_robots,
            'focus_keyword' => $seo?->focus_keyword,
            'open_graph' => [
                'title' => $ogTitle,
                'description' => $ogDescription,
                'image' => $ogImage,
                'site_name' => $siteName,
                'url' => $canonical,
            ],
            'twitter' => [
                'card' => $seo?->twitter_card ?: $settings->twitter_card,
                'title' => $seo?->twitter_title ?: $ogTitle,
                'description' => $seo?->twitter_description ?: $ogDescription,
                'image' => $this->image($seo?->twitterImage) ?? $ogImage,
                'site' => $settings->twitter_site,
            ],
            'schema' => [
                'type' => $seo?->schema_type ?: ($fallback['schema_type'] ?? null),
                'json_ld' => $seo?->schema_json,
            ],
        ];
    }

    /**
     * Nama website: SEO global, lalu nama organisasi, lalu nama tenant.
     */
    public function siteName(): string
    {
        $settings = $this->settings();

        return $settings->site_name ?: $settings->organization_name ?: $this->context->get()->name;
    }

    public function settings(): SeoSetting
    {
        return $this->settings ??= SeoSetting::query()
            ->with(['defaultOgImage', 'organizationLogo'])
            ->firstOrNew();
    }

    /**
     * @return array{url: string, width: int|null, height: int|null, alt: string|null}|null
     */
    public function image(?Media $media): ?array
    {
        if ($media === null) {
            return null;
        }

        return [
            'url' => $media->url(),
            'width' => $media->width,
            'height' => $media->height,
            'alt' => $media->alt_text,
        ];
    }
}
