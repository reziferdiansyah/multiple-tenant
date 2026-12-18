<?php

namespace App\Modules\Admin\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreTenantRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $ownerExists = User::where('email', $this->input('owner.email'))->exists();

        return [
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('tenants', 'slug')],
            'business_type' => ['nullable', 'string', 'max:100'],
            'timezone' => ['nullable', 'timezone:all'],
            'modules' => ['array'],
            'modules.*' => ['string', Rule::exists('modules', 'slug')],
            'owner' => ['required', 'array'],
            'owner.email' => ['required', 'email', 'max:255'],
            'owner.name' => [Rule::requiredIf(! $ownerExists), 'nullable', 'string', 'max:150'],
            'owner.password' => [Rule::requiredIf(! $ownerExists), 'nullable', Password::min(8)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'slug.regex' => 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.',
            'owner.name.required' => 'Nama owner wajib diisi untuk akun baru.',
            'owner.password.required' => 'Password owner wajib diisi untuk akun baru.',
        ];
    }
}
