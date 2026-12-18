<?php

namespace App\Modules\Cms\Http\Requests;

use App\Core\Media\MediaRules;
use App\Core\Seo\SeoRules;
use App\Core\Tenancy\TenantContext;
use App\Enums\PublishStatus;
use App\Models\Article;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ArticleRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Article|null $article */
        $article = $this->route('article');
        $tenantId = app(TenantContext::class)->id();
        $required = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'title' => [$required, 'string', 'max:200'],
            'slug' => [
                'nullable', 'string', 'max:210', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('articles', 'slug')->where('tenant_id', $tenantId)->ignore($article?->id),
            ],
            'category_id' => ['nullable', 'integer', Rule::exists('article_categories', 'id')->where('tenant_id', $tenantId)],
            'excerpt' => ['nullable', 'string', 'max:500'],
            'content' => ['nullable', 'string', 'max:200000'],
            'cover_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'min:2', 'max:60'],
            'status' => [$required, Rule::enum(PublishStatus::class)],
            'published_at' => ['nullable', 'date'],
            'seo' => ['nullable', 'array'],
            ...SeoRules::rules('seo.'),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'slug.regex' => 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.',
            'slug.unique' => 'Slug ini sudah dipakai artikel lain.',
            'tags.max' => 'Maksimal 10 tag per artikel.',
        ];
    }
}
