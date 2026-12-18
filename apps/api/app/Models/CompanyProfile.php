<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Core\Website\RevalidatesWebsite;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Satu profil perusahaan per tenant (identitas dan kontak untuk website).
 *
 * @property array<string, string>|null $social_links
 * @property array<string, array{open: bool, from?: string|null, to?: string|null}>|null $operating_hours
 * @property array<string, string>|null $legal_info
 */
#[Fillable([
    'company_name', 'tagline', 'description', 'logo_media_id', 'favicon_media_id',
    'phone', 'email', 'whatsapp', 'address', 'social_links', 'operating_hours',
    'google_maps_url', 'latitude', 'longitude', 'legal_info',
])]
class CompanyProfile extends Model
{
    use Auditable, BelongsToTenant, RevalidatesWebsite;

    protected function casts(): array
    {
        return [
            'social_links' => 'array',
            'operating_hours' => 'array',
            'legal_info' => 'array',
            'latitude' => 'float',
            'longitude' => 'float',
        ];
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function logo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'logo_media_id');
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function favicon(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'favicon_media_id');
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        return ['company-profile'];
    }
}
