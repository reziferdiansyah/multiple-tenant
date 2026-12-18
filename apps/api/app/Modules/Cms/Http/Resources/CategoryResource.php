<?php

namespace App\Modules\Cms\Http\Resources;

use App\Models\ArticleCategory;
use App\Models\PortfolioCategory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin PortfolioCategory|ArticleCategory
 */
class CategoryResource extends JsonResource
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
            'sort_order' => $this->sort_order,
            'items_count' => $this->whenCounted('items'),
        ];
    }
}
