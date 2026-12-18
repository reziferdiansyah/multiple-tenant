<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Core\Website\RevalidatesWebsite;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * SEO khusus untuk satu konten (seoable) atau satu halaman statis (page_key).
 *
 * @property string|null $page_key
 * @property string|null $meta_title
 * @property string|null $meta_description
 * @property string|null $canonical_url
 * @property string|null $robots
 * @property string|null $og_title
 * @property string|null $og_description
 * @property string|null $twitter_card
 * @property string|null $twitter_title
 * @property string|null $twitter_description
 * @property string|null $focus_keyword
 * @property string|null $schema_type
 * @property array<string, mixed>|null $schema_json
 */
#[Fillable([
    'page_key', 'meta_title', 'meta_description', 'canonical_url', 'robots', 'og_title', 'og_description',
    'og_media_id', 'twitter_card', 'twitter_title', 'twitter_description', 'twitter_media_id',
    'focus_keyword', 'schema_type', 'schema_json',
])]
class SeoMetadata extends Model
{
    use Auditable, BelongsToTenant, RevalidatesWebsite;

    protected $table = 'seo_metadata';

    protected function casts(): array
    {
        return [
            'schema_json' => 'array',
        ];
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function seoable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function ogImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'og_media_id');
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function twitterImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'twitter_media_id');
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        if ($this->page_key !== null) {
            return ['seo'];
        }

        return match ($this->getAttribute('seoable_type')) {
            'service' => ['services'],
            'portfolio' => ['portfolio'],
            'article' => ['articles'],
            default => [],
        };
    }
}
