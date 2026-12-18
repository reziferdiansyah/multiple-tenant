<?php

namespace App\Core\Content;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Slug unik per tenant (query sudah di-scope oleh BelongsToTenant): bor-sumur, bor-sumur-2, ...
 */
final class UniqueSlug
{
    /**
     * @param  Builder<covariant Model>  $query  termasuk data terhapus (withTrashed) jika model memakai SoftDeletes
     */
    public static function make(Builder $query, string $source, string $fallback, ?int $ignoreId = null): string
    {
        $base = Str::limit(Str::slug($source), 150, '') ?: $fallback;
        $slug = $base;
        $i = 2;

        while ((clone $query)->where('slug', $slug)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
