<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\SeoMetadata;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * SEO khusus apa adanya (untuk form Backoffice), bukan hasil fallback.
 *
 * @mixin SeoMetadata
 */
class SeoMetadataResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'canonical_url' => $this->canonical_url,
            'robots' => $this->robots,
            'og_title' => $this->og_title,
            'og_description' => $this->og_description,
            'og_media_id' => $this->og_media_id,
            'og_image' => $this->whenLoaded('ogImage', fn () => $this->ogImage ? new MediaResource($this->ogImage) : null),
            'twitter_card' => $this->twitter_card,
            'twitter_title' => $this->twitter_title,
            'twitter_description' => $this->twitter_description,
            'twitter_media_id' => $this->twitter_media_id,
            'twitter_image' => $this->whenLoaded('twitterImage', fn () => $this->twitterImage ? new MediaResource($this->twitterImage) : null),
            'focus_keyword' => $this->focus_keyword,
            'schema_type' => $this->schema_type,
            'schema_json' => $this->schema_json,
        ];
    }
}
