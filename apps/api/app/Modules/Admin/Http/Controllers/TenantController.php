<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Modules\Admin\Actions\CreateTenant;
use App\Modules\Admin\Http\Requests\StoreTenantRequest;
use App\Modules\Admin\Http\Requests\UpdateTenantRequest;
use App\Modules\Admin\Http\Resources\TenantResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Super Admin: kelola tenant. Tenant tidak dihapus; nonaktifkan dengan status suspended.
 */
class TenantController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));

        $tenants = Tenant::query()
            ->withCount('memberships')
            ->when($search !== '', fn ($query) => $query->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('slug', 'like', "%{$search}%")))
            ->orderBy('name')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return TenantResource::collection($tenants);
    }

    public function store(StoreTenantRequest $request, CreateTenant $createTenant): TenantResource
    {
        $tenant = $createTenant->handle($request->validated());

        return new TenantResource($tenant->load('domains')->loadCount('memberships'));
    }

    public function show(Tenant $tenant): TenantResource
    {
        return new TenantResource($tenant->load('domains')->loadCount('memberships'));
    }

    public function update(UpdateTenantRequest $request, Tenant $tenant): TenantResource
    {
        $tenant->update($request->validated());

        return new TenantResource($tenant->load('domains')->loadCount('memberships'));
    }
}
