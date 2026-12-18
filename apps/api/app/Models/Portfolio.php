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
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Hasil kerja usaha (proyek selesai) untuk website.
 *
 * @property int $id
 * @property int|null $category_id
 * @property string $title
 * @property string $slug
 * @property string|null $summary
 * @property string|null $description
 * @property string|null $client_name
 * @property string|null $location
 * @property Carbon|null $completed_at
 * @property PublishStatus $status
 * @property bool $is_featured
 * @property int $sort_order
 */
#[Fillable([
    'category_id', 'title', 'slug', 'summary', 'description', 'client_name', 'location',
    'completed_at', 'cover_media_id', 'status', 'is_featured', 'sort_order',
])]
class Portfolio extends Model
{
    use Auditable, BelongsToTenant, HasSeo, RevalidatesWebsite, SoftDeletes;

    protected $attributes = [
        'status' => 'draft',
        'is_featured' => false,
        'sort_order' => 0,
    ];

    protected function casts(): array
    {
        return [
            'status' => PublishStatus::class,
            'is_featured' => 'boolean',
            'completed_at' => 'date',
            'sort_order' => 'integer',
        ];
    }

    /**
     * @param  Builder<Portfolio>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->where('status', PublishStatus::Published);
    }

    /**
     * @return BelongsTo<PortfolioCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(PortfolioCategory::class, 'category_id');
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_media_id');
    }

    /**
     * Galeri foto, urut sesuai pilihan di Backoffice.
     *
     * @return BelongsToMany<Media, $this>
     */
    public function gallery(): BelongsToMany
    {
        return $this->belongsToMany(Media::class, 'portfolio_media')
            ->withPivot(['caption', 'sort_order'])
            ->orderByPivot('sort_order');
    }

    public function seoPath(): string
    {
        return '/portofolio/'.$this->slug;
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        return ['portfolio', 'sitemap'];
    }
}
