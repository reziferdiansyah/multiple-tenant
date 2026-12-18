<?php

namespace App\Modules\Access\Http\Requests;

use App\Core\Tenancy\TenantContext;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreMemberRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $userExists = User::where('email', $this->input('email'))->exists();

        return [
            'email' => ['required', 'email', 'max:255'],
            'name' => [Rule::requiredIf(! $userExists), 'nullable', 'string', 'max:150'],
            'password' => [Rule::requiredIf(! $userExists), 'nullable', Password::min(8)],
            'role_ids' => ['required', 'array', 'min:1'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')->where('tenant_id', app(TenantContext::class)->id())],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama wajib diisi untuk akun baru.',
            'password.required' => 'Password wajib diisi untuk akun baru.',
            'role_ids.required' => 'Pilih minimal satu role.',
        ];
    }
}
