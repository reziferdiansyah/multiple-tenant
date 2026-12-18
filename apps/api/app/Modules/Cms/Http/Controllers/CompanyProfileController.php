<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use App\Modules\Cms\Http\Requests\CompanyProfileRequest;
use App\Modules\Cms\Http\Resources\CompanyProfileResource;
use Illuminate\Http\JsonResponse;

class CompanyProfileController extends Controller
{
    public function show(TenantContext $context): CompanyProfileResource
    {
        $profile = CompanyProfile::query()->with(['logo', 'favicon'])->first()
            ?? new CompanyProfile(['company_name' => $context->get()->name]);

        return new CompanyProfileResource($profile);
    }

    public function update(CompanyProfileRequest $request): JsonResponse
    {
        $data = $request->validated();

        foreach (['social_links', 'legal_info'] as $field) {
            if (isset($data[$field])) {
                $data[$field] = array_filter($data[$field], fn ($value) => filled($value));
            }
        }

        $profile = CompanyProfile::query()->firstOrNew();
        $profile->fill($data)->save();

        // Selalu 200: bagi pengguna ini menyimpan form, bukan membuat data baru.
        return (new CompanyProfileResource($profile->load(['logo', 'favicon'])))->response()->setStatusCode(200);
    }
}
