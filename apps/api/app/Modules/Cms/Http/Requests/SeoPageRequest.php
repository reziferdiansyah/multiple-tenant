<?php

namespace App\Modules\Cms\Http\Requests;

use App\Core\Seo\SeoRules;
use Illuminate\Foundation\Http\FormRequest;

class SeoPageRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return SeoRules::rules();
    }
}
