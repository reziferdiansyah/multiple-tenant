<?php

namespace App\Core\Seo;

use App\Core\Media\MediaRules;
use Illuminate\Validation\Rule;

/**
 * Aturan validasi field SEO, dipakai bersama oleh semua form konten dan halaman.
 */
final class SeoRules
{
    public const FIELDS = [
        'meta_title', 'meta_description', 'canonical_url', 'robots', 'og_title', 'og_description',
        'og_media_id', 'twitter_card', 'twitter_title', 'twitter_description', 'twitter_media_id',
        'focus_keyword', 'schema_type', 'schema_json',
    ];

    /**
     * @return array<string, mixed>
     */
    public static function rules(string $prefix = ''): array
    {
        return [
            "{$prefix}meta_title" => ['nullable', 'string', 'max:255'],
            "{$prefix}meta_description" => ['nullable', 'string', 'max:500'],
            "{$prefix}canonical_url" => ['nullable', 'url:http,https', 'max:2048'],
            "{$prefix}robots" => ['nullable', Rule::in(config('seo.robots'))],
            "{$prefix}og_title" => ['nullable', 'string', 'max:255'],
            "{$prefix}og_description" => ['nullable', 'string', 'max:500'],
            "{$prefix}og_media_id" => ['nullable', 'integer', MediaRules::exists()],
            "{$prefix}twitter_card" => ['nullable', Rule::in(config('seo.twitter_cards'))],
            "{$prefix}twitter_title" => ['nullable', 'string', 'max:255'],
            "{$prefix}twitter_description" => ['nullable', 'string', 'max:500'],
            "{$prefix}twitter_media_id" => ['nullable', 'integer', MediaRules::exists()],
            "{$prefix}focus_keyword" => ['nullable', 'string', 'max:100'],
            "{$prefix}schema_type" => ['nullable', Rule::in(config('seo.schema_types'))],
            "{$prefix}schema_json" => ['nullable', 'array'],
        ];
    }

    /**
     * Ambil hanya field SEO; string kosong menjadi null.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function normalize(array $data): array
    {
        $clean = [];

        foreach (self::FIELDS as $field) {
            $value = $data[$field] ?? null;
            $clean[$field] = is_string($value) && trim($value) === '' ? null : $value;
        }

        return $clean;
    }
}
