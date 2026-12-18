<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Seo\HasSeo;
use App\Core\Tenancy\BelongsToTenant;
use App\Core\Website\RevalidatesWebsite;
use App\Enums\PublishStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Layanan yang ditampilkan di website tenant.
 *
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property string|null $short_description
 * @property string|null $description
 * @property string|null $price
 * @property string|null $price_label
 * @property PublishStatus $status
 * @property int $sort_order
 */
#[Fillable(['name', 'slug', 'short_description', 'description', 'image_media_id', 'price', 'price_label', 'status', 'sort_order'])]
class Service extends Model
{
    use Auditable, BelongsToTenant, HasSeo, RevalidatesWebsite, SoftDeletes;

    protected $attributes = [
        'status' => 'draft',
        'sort_order' => 0,
    ];

    protected function casts(): array
    {
        return [
            'status' => PublishStatus::class,
            'price' => 'decimal:2',
            'sort_order' => 'integer',
        ];
    }

    /**
     * @param  Builder<Service>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->where('status', PublishStatus::Published);
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function image(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'image_media_id');
    }

    public function seoPath(): string
    {
        return '/layanan/'.$this->slug;
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        return ['services', 'sitemap'];
    }
}
