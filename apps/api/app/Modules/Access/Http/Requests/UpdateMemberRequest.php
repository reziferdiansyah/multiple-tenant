<?php

namespace App\Modules\Access\Http\Requests;

use App\Core\Tenancy\TenantContext;
use App\Enums\MembershipStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMemberRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'role_ids' => ['sometimes', 'array', 'min:1'],
            'role_ids.*' => ['integer', Rule::exists('roles', 'id')->where('tenant_id', app(TenantContext::class)->id())],
            'status' => ['sometimes', Rule::enum(MembershipStatus::class)],
        ];
    }
}
