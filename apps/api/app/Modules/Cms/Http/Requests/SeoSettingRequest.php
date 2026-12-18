<?php

namespace App\Modules\Cms\Http\Requests;

use App\Core\Media\MediaRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SeoSettingRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'site_name' => ['nullable', 'string', 'max:150'],
            'default_title' => ['nullable', 'string', 'max:255'],
            'title_separator' => ['required', 'string', 'max:10'],
            'default_description' => ['nullable', 'string', 'max:500'],
            'default_og_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'default_robots' => ['required', Rule::in(config('seo.robots'))],
            'canonical_base_url' => ['nullable', 'url:https,http', 'max:255'],
            'twitter_card' => ['required', Rule::in(config('seo.twitter_cards'))],
            'twitter_site' => ['nullable', 'string', 'max:50', 'regex:/^@?[A-Za-z0-9_]{1,15}$/'],
            'organization_name' => ['nullable', 'string', 'max:150'],
            'organization_logo_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'social_profiles' => ['nullable', 'array'],
            'social_profiles.*' => ['nullable', 'url:http,https', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['twitter_site.regex' => 'Isi username X/Twitter, contoh @emodbor.'];
    }
}
