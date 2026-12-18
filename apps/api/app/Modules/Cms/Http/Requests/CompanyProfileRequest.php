<?php

namespace App\Modules\Cms\Http\Requests;

use App\Core\Media\MediaRules;
use Illuminate\Foundation\Http\FormRequest;

class CompanyProfileRequest extends FormRequest
{
    public const SOCIALS = ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x'];

    public const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    public const LEGAL = ['legal_name', 'nib', 'npwp'];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $rules = [
            'company_name' => ['required', 'string', 'max:150'],
            'tagline' => ['nullable', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'logo_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'favicon_media_id' => ['nullable', 'integer', MediaRules::exists()],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:255'],
            'whatsapp' => ['nullable', 'string', 'max:50', 'regex:/^\+?[0-9 \-]{8,20}$/'],
            'address' => ['nullable', 'string', 'max:1000'],
            'social_links' => ['nullable', 'array:'.implode(',', self::SOCIALS)],
            'operating_hours' => ['nullable', 'array:'.implode(',', self::DAYS)],
            'google_maps_url' => ['nullable', 'url:http,https', 'max:2048'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'legal_info' => ['nullable', 'array:'.implode(',', self::LEGAL)],
        ];

        foreach (self::SOCIALS as $social) {
            $rules["social_links.{$social}"] = ['nullable', 'url:http,https', 'max:500'];
        }

        foreach (self::DAYS as $day) {
            $rules["operating_hours.{$day}"] = ['array'];
            $rules["operating_hours.{$day}.open"] = ['required_with:operating_hours.'.$day, 'boolean'];
            $rules["operating_hours.{$day}.from"] = ['nullable', "required_if_accepted:operating_hours.{$day}.open", 'date_format:H:i'];
            $rules["operating_hours.{$day}.to"] = ['nullable', "required_if_accepted:operating_hours.{$day}.open", 'date_format:H:i'];
        }

        foreach (self::LEGAL as $field) {
            $rules["legal_info.{$field}"] = ['nullable', 'string', 'max:100'];
        }

        return $rules;
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'whatsapp.regex' => 'Nomor WhatsApp hanya boleh angka, spasi, tanda hubung, dan + di depan.',
            'operating_hours.*.from.required_if_accepted' => 'Isi jam buka.',
            'operating_hours.*.to.required_if_accepted' => 'Isi jam tutup.',
        ];
    }
}
