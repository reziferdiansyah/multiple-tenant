<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\CompanyProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CompanyProfile
 */
class CompanyProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'company_name' => $this->company_name,
            'tagline' => $this->tagline,
            'description' => $this->description,
            'logo_media_id' => $this->logo_media_id,
            'logo' => $this->logo ? new MediaResource($this->logo) : null,
            'favicon_media_id' => $this->favicon_media_id,
            'favicon' => $this->favicon ? new MediaResource($this->favicon) : null,
            'phone' => $this->phone,
            'email' => $this->email,
            'whatsapp' => $this->whatsapp,
            'address' => $this->address,
            'social_links' => (object) ($this->social_links ?? []),
            'operating_hours' => (object) ($this->operating_hours ?? []),
            'google_maps_url' => $this->google_maps_url,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'legal_info' => (object) ($this->legal_info ?? []),
            'updated_at' => $this->updated_at,
        ];
    }
}
