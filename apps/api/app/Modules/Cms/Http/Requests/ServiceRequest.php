<?php

namespace App\Modules\Cms\Http\Requests;

use App\Core\Media\MediaRules;
use App\Core\Seo\SeoRules;
use App\Core\Tenancy\TenantContext;
use App\Enums\PublishStatus;
use App\Models\Service;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ServiceRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Service|null $service */
        $service = $this->route('service');
        $required = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'name' => [$required, 'string', 'max:150'],
            'slug' => [
                'nullable', 'string', 'max:160', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('services', 'slug')->where('tenant_id', app(TenantContext::class)->id())->ignore($service?->id),
            ],
            'short_description' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:20000'],
            'image_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'price' => ['nullable', 'numeric', 'min:0', 'max:9999999999999'],
            'price_label' => ['nullable', 'string', 'max:100'],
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
            'slug.unique' => 'Slug ini sudah dipakai layanan lain.',
        ];
    }
}
