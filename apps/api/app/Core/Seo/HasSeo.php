<?php

namespace App\Core\Seo;

use App\Models\SeoMetadata;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphOne;

/**
 * Konten yang punya SEO sendiri (service, portfolio, artikel).
 *
 * @mixin Model
 */
trait HasSeo
{
    /**
     * @return MorphOne<SeoMetadata, $this>
     */
    public function seo(): MorphOne
    {
        return $this->morphOne(SeoMetadata::class, 'seoable');
    }

    /**
     * Simpan SEO dari payload request (null berarti tidak diubah).
     *
     * @param  array<string, mixed>|null  $data
     */
    public function saveSeo(?array $data): void
    {
        if ($data === null) {
            return;
        }

        $this->seo()->updateOrCreate([], SeoRules::normalize($data));
    }

    /**
     * Path halaman detail di website tenant, untuk canonical URL dan sitemap.
     */
    abstract public function seoPath(): string;
}
