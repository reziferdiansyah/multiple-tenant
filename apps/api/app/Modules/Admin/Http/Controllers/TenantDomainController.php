<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantDomain;
use App\Modules\Admin\Http\Resources\TenantDomainResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TenantDomainController extends Controller
{
    public function index(Tenant $tenant): AnonymousResourceCollection
    {
        return TenantDomainResource::collection($tenant->domains()->orderByDesc('is_primary')->orderBy('domain')->get());
    }

    public function store(Request $request, Tenant $tenant): TenantDomainResource
    {
        $data = $request->validate([
            'domain' => ['required', 'string', 'max:255', 'regex:/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/', Rule::unique('tenant_domains', 'domain')],
            'is_primary' => ['boolean'],
        ], ['domain.regex' => 'Format domain tidak valid (contoh: emodbor.com, tanpa http://).']);

        $domain = DB::transaction(function () use ($tenant, $data): TenantDomain {
            $isPrimary = ($data['is_primary'] ?? false) || ! $tenant->domains()->exists();

            if ($isPrimary) {
                $tenant->domains()->update(['is_primary' => false]);
            }

            return $tenant->domains()->create(['domain' => strtolower($data['domain']), 'is_primary' => $isPrimary]);
        });

        return new TenantDomainResource($domain);
    }

    public function makePrimary(Tenant $tenant, TenantDomain $domain): TenantDomainResource
    {
        DB::transaction(function () use ($tenant, $domain): void {
            $tenant->domains()->whereKeyNot($domain->id)->update(['is_primary' => false]);
            $domain->update(['is_primary' => true]);
        });

        return new TenantDomainResource($domain);
    }

    public function destroy(Tenant $tenant, TenantDomain $domain): Response
    {
        $domain->delete();

        return response()->noContent();
    }
}
