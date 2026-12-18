<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantApiKey;
use App\Modules\Admin\Actions\CreateTenantApiKey;
use App\Modules\Admin\Http\Resources\TenantApiKeyResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class TenantApiKeyController extends Controller
{
    public function index(Tenant $tenant): AnonymousResourceCollection
    {
        return TenantApiKeyResource::collection($tenant->apiKeys()->latest('id')->get());
    }

    /**
     * Plain key hanya dikembalikan pada respons ini.
     */
    public function store(Request $request, Tenant $tenant, CreateTenantApiKey $createKey): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:100']]);

        [$apiKey, $plainKey] = $createKey->handle($tenant, $data['name']);

        return (new TenantApiKeyResource($apiKey))
            ->additional(['meta' => ['plain_key' => $plainKey]])
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Tenant $tenant, TenantApiKey $apiKey): TenantApiKeyResource
    {
        if (! $apiKey->isRevoked()) {
            $apiKey->update(['revoked_at' => now()]);
        }

        return new TenantApiKeyResource($apiKey);
    }
}
