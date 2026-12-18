<?php

namespace App\Modules\Cms\Http\Requests;

use App\Core\Media\MediaRules;
use App\Core\Seo\SeoRules;
use App\Core\Tenancy\TenantContext;
use App\Enums\PublishStatus;
use App\Models\Portfolio;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PortfolioRequest extends FormRequest
{
    public const MAX_GALLERY = 50;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Portfolio|null $portfolio */
        $portfolio = $this->route('portfolio');
        $tenantId = app(TenantContext::class)->id();
        $required = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'title' => [$required, 'string', 'max:150'],
            'slug' => [
                'nullable', 'string', 'max:160', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('portfolios', 'slug')->where('tenant_id', $tenantId)->ignore($portfolio?->id),
            ],
            'category_id' => ['nullable', 'integer', Rule::exists('portfolio_categories', 'id')->where('tenant_id', $tenantId)],
            'summary' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:20000'],
            'client_name' => ['nullable', 'string', 'max:150'],
            'location' => ['nullable', 'string', 'max:150'],
            'completed_at' => ['nullable', 'date'],
            'cover_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'gallery' => ['nullable', 'array', 'max:'.self::MAX_GALLERY],
            'gallery.*.media_id' => ['required', 'integer', 'distinct', MediaRules::exists()],
            'gallery.*.caption' => ['nullable', 'string', 'max:255'],
            'is_featured' => ['sometimes', 'boolean'],
            'status' => [$required, Rule::enum(PublishStatus::class)],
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
            'slug.unique' => 'Slug ini sudah dipakai portofolio lain.',
            'gallery.max' => 'Galeri maksimal '.self::MAX_GALLERY.' foto.',
        ];
    }
}
