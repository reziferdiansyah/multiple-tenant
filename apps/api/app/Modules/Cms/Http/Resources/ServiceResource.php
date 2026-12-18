<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Service
 */
class ServiceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'short_description' => $this->short_description,
            'description' => $this->description,
            'image_media_id' => $this->image_media_id,
            'image' => $this->whenLoaded('image', fn () => $this->image ? new MediaResource($this->image) : null),
            'price' => $this->price,
            'price_label' => $this->price_label,
            'status' => $this->status->value,
            'sort_order' => $this->sort_order,
            'seo' => $this->whenLoaded('seo', fn () => $this->seo ? new SeoMetadataResource($this->seo) : null),
            'updated_at' => $this->updated_at,
        ];
    }
}
