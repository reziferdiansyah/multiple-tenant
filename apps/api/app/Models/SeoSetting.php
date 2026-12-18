<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Core\Website\RevalidatesWebsite;
use App\Core\Website\WebsiteSync;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SEO global tenant; fallback untuk halaman/konten yang belum punya SEO khusus.
 *
 * @property string|null $site_name
 * @property string|null $default_title
 * @property string $title_separator
 * @property string|null $default_description
 * @property string $default_robots
 * @property string|null $canonical_base_url
 * @property string $twitter_card
 * @property string|null $twitter_site
 * @property string|null $organization_name
 * @property array<string, string>|null $social_profiles
 */
#[Fillable([
    'site_name', 'default_title', 'title_separator', 'default_description', 'default_og_media_id',
    'default_robots', 'canonical_base_url', 'twitter_card', 'twitter_site', 'organization_name',
    'organization_logo_media_id', 'social_profiles',
])]
class SeoSetting extends Model
{
    use Auditable, BelongsToTenant, RevalidatesWebsite;

    protected $attributes = [
        'title_separator' => '|',
        'default_robots' => 'index,follow',
        'twitter_card' => 'summary_large_image',
    ];

    protected function casts(): array
    {
        return [
            'social_profiles' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function defaultOgImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'default_og_media_id');
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function organizationLogo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'organization_logo_media_id');
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        return [WebsiteSync::ALL];
    }
}
