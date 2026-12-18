<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Modules\Cms\Http\Requests\ServiceRequest;
use App\Modules\Cms\Http\Resources\ServiceResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Layanan tenant aktif ({service} di-scope oleh BelongsToTenant).
 */
class ServiceController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));

        $services = Service::query()
            ->with('image')
            ->when($search !== '', fn ($query) => $query->where('name', 'like', "%{$search}%"))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return ServiceResource::collection($services);
    }

    public function show(Service $service): ServiceResource
    {
        return new ServiceResource($service->load(['image', 'seo.ogImage', 'seo.twitterImage']));
    }

    public function store(ServiceRequest $request): ServiceResource
    {
        $data = $request->validated();

        $service = DB::transaction(function () use ($data): Service {
            $service = Service::create([
                ...Arr::except($data, ['seo', 'slug']),
                'slug' => $data['slug'] ?? $this->uniqueSlug($data['name']),
                'sort_order' => (int) Service::query()->max('sort_order') + 1,
            ]);
            $service->saveSeo($data['seo'] ?? null);

            return $service;
        });

        return $this->show($service);
    }

    public function update(ServiceRequest $request, Service $service): ServiceResource
    {
        $data = $request->validated();

        DB::transaction(function () use ($service, $data): void {
            $attributes = Arr::except($data, ['seo']);

            if (array_key_exists('slug', $attributes) && blank($attributes['slug'])) {
                $attributes['slug'] = $this->uniqueSlug($data['name'] ?? $service->name, $service->id);
            }

            $service->update($attributes);
            $service->saveSeo($data['seo'] ?? null);
        });

        return $this->show($service->refresh());
    }

    public function destroy(Service $service): Response
    {
        $service->delete();

        return response()->noContent();
    }

    /**
     * Simpan urutan tampil dari hasil drag di Backoffice.
     */
    public function reorder(Request $request): AnonymousResourceCollection
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'distinct', Rule::exists('services', 'id')->where('tenant_id', app(TenantContext::class)->id())->whereNull('deleted_at')],
        ])['ids'];

        DB::transaction(function () use ($ids): void {
            foreach (array_values($ids) as $index => $id) {
                Service::query()->whereKey($id)->update(['sort_order' => $index + 1]);
            }
        });

        return $this->index($request->merge(['search' => null]));
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'layanan';
        $slug = $base;
        $i = 2;

        while (Service::withTrashed()->where('slug', $slug)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
