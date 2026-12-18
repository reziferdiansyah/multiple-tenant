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
 * Artikel/blog. Terjadwal = status published dengan published_at di masa depan.
 *
 * @property int $id
 * @property int|null $category_id
 * @property int|null $author_id
 * @property string $title
 * @property string $slug
 * @property string|null $excerpt
 * @property string|null $content
 * @property PublishStatus $status
 * @property Carbon|null $published_at
 * @property int $reading_minutes
 */
#[Fillable([
    'category_id', 'author_id', 'title', 'slug', 'excerpt', 'content', 'cover_media_id',
    'status', 'published_at', 'reading_minutes',
])]
class Article extends Model
{
    use Auditable, BelongsToTenant, HasSeo, RevalidatesWebsite, SoftDeletes;

    protected $attributes = [
        'status' => 'draft',
        'reading_minutes' => 1,
    ];

    protected function casts(): array
    {
        return [
            'status' => PublishStatus::class,
            'published_at' => 'datetime',
            'reading_minutes' => 'integer',
        ];
    }

    /**
     * Artikel yang sudah tayang (jadwalnya sudah lewat).
     *
     * @param  Builder<Article>  $query
     */
    public function scopeLive(Builder $query): void
    {
        $query->where('status', PublishStatus::Published)->where('published_at', '<=', now());
    }

    /**
     * draft, scheduled, atau published: status yang dilihat pengguna.
     */
    public function displayStatus(): string
    {
        if ($this->status === PublishStatus::Draft) {
            return 'draft';
        }

        return $this->published_at?->isFuture() ? 'scheduled' : 'published';
    }

    /**
     * @return BelongsTo<ArticleCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(ArticleCategory::class, 'category_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_media_id');
    }

    /**
     * @return BelongsToMany<Tag, $this>
     */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class)->orderBy('name');
    }

    public function seoPath(): string
    {
        return '/artikel/'.$this->slug;
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        return ['articles', 'sitemap'];
    }
}
