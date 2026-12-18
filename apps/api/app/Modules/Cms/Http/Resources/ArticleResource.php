<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\Article;
use App\Models\Tag;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Article
 */
class ArticleResource extends JsonResource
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
            'excerpt' => $this->excerpt,
            'content' => $this->when($request->routeIs('backoffice.articles.show', 'backoffice.articles.store', 'backoffice.articles.update'), $this->content),
            'category_id' => $this->category_id,
            'category' => $this->whenLoaded('category', fn () => $this->category ? ['id' => $this->category->id, 'name' => $this->category->name] : null),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->map(fn (Tag $tag) => $tag->name)->values()),
            'cover_media_id' => $this->cover_media_id,
            'cover' => $this->whenLoaded('cover', fn () => $this->cover ? new MediaResource($this->cover) : null),
            'status' => $this->status->value,
            'display_status' => $this->displayStatus(),
            'published_at' => $this->published_at,
            'reading_minutes' => $this->reading_minutes,
            'author' => $this->whenLoaded('author', fn () => $this->author ? ['id' => $this->author->id, 'name' => $this->author->name] : null),
            'seo' => $this->whenLoaded('seo', fn () => $this->seo ? new SeoMetadataResource($this->seo) : null),
            'updated_at' => $this->updated_at,
        ];
    }
}
