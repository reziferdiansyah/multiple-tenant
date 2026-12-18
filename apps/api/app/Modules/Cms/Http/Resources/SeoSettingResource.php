<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\SeoSetting;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SeoSetting
 */
class SeoSettingResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'site_name' => $this->site_name,
            'default_title' => $this->default_title,
            'title_separator' => $this->title_separator,
            'default_description' => $this->default_description,
            'default_og_media_id' => $this->default_og_media_id,
            'default_og_image' => $this->defaultOgImage ? new MediaResource($this->defaultOgImage) : null,
            'default_robots' => $this->default_robots,
            'canonical_base_url' => $this->canonical_base_url,
            'twitter_card' => $this->twitter_card,
            'twitter_site' => $this->twitter_site,
            'organization_name' => $this->organization_name,
            'organization_logo_media_id' => $this->organization_logo_media_id,
            'organization_logo' => $this->organizationLogo ? new MediaResource($this->organizationLogo) : null,
            'social_profiles' => (object) ($this->social_profiles ?? []),
        ];
    }
}
