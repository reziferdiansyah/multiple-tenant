<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\Media;
use App\Models\Portfolio;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Portfolio
 */
class PortfolioResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'slug' => $this->slug,
            'category_id' => $this->category_id,
            'category' => $this->whenLoaded('category', fn () => $this->category ? ['id' => $this->category->id, 'name' => $this->category->name] : null),
            'summary' => $this->summary,
            'description' => $this->description,
            'client_name' => $this->client_name,
            'location' => $this->location,
            'completed_at' => $this->completed_at?->toDateString(),
            'cover_media_id' => $this->cover_media_id,
            'cover' => $this->whenLoaded('cover', fn () => $this->cover ? new MediaResource($this->cover) : null),
            'gallery' => $this->whenLoaded('gallery', fn () => $this->gallery->map(fn (Media $media) => [
                'media' => new MediaResource($media),
                'caption' => $media->getRelationValue('pivot')?->caption,
            ])),
            'gallery_count' => $this->whenCounted('gallery'),
            'is_featured' => $this->is_featured,
            'status' => $this->status->value,
            'sort_order' => $this->sort_order,
            'seo' => $this->whenLoaded('seo', fn () => $this->seo ? new SeoMetadataResource($this->seo) : null),
            'updated_at' => $this->updated_at,
        ];
    }
}
