<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Content\UniqueSlug;
use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\Portfolio;
use App\Modules\Cms\Http\Requests\PortfolioRequest;
use App\Modules\Cms\Http\Resources\PortfolioResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Portofolio tenant aktif ({portfolio} di-scope oleh BelongsToTenant).
 */
class PortfolioController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));

        $portfolios = Portfolio::query()
            ->with(['cover', 'category'])
            ->withCount('gallery')
            ->when($search !== '', fn ($query) => $query->where(fn ($q) => $q
                ->where('title', 'like', "%{$search}%")
                ->orWhere('client_name', 'like', "%{$search}%")
                ->orWhere('location', 'like', "%{$search}%")))
            ->when($request->query('category_id'), fn ($query, $id) => $query->where('category_id', $id))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return PortfolioResource::collection($portfolios);
    }

    public function show(Portfolio $portfolio): PortfolioResource
    {
        return new PortfolioResource($portfolio->load(['cover', 'category', 'gallery', 'seo.ogImage', 'seo.twitterImage']));
    }

    public function store(PortfolioRequest $request): JsonResponse
    {
        $data = $request->validated();

        $portfolio = DB::transaction(function () use ($data): Portfolio {
            $portfolio = Portfolio::create([
                ...Arr::except($data, ['seo', 'slug', 'gallery']),
                'slug' => $data['slug'] ?? UniqueSlug::make(Portfolio::withTrashed(), $data['title'], 'portofolio'),
                'sort_order' => (int) Portfolio::query()->max('sort_order') + 1,
            ]);
            $this->syncGallery($portfolio, $data['gallery'] ?? []);
            $portfolio->saveSeo($data['seo'] ?? null);

            return $portfolio;
        });

        return $this->show($portfolio)->response()->setStatusCode(201);
    }

    public function update(PortfolioRequest $request, Portfolio $portfolio): PortfolioResource
    {
        $data = $request->validated();

        DB::transaction(function () use ($portfolio, $data): void {
            $attributes = Arr::except($data, ['seo', 'gallery']);

            if (array_key_exists('slug', $attributes) && blank($attributes['slug'])) {
                $attributes['slug'] = UniqueSlug::make(Portfolio::withTrashed(), $data['title'] ?? $portfolio->title, 'portofolio', $portfolio->id);
            }

            $portfolio->update($attributes);

            if (array_key_exists('gallery', $data)) {
                $this->syncGallery($portfolio, $data['gallery'] ?? []);
            }

            $portfolio->saveSeo($data['seo'] ?? null);
        });

        return $this->show($portfolio->refresh());
    }

    public function destroy(Portfolio $portfolio): Response
    {
        $portfolio->delete();

        return response()->noContent();
    }

    public function reorder(Request $request): AnonymousResourceCollection
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'distinct', Rule::exists('portfolios', 'id')->where('tenant_id', app(TenantContext::class)->id())->whereNull('deleted_at')],
        ])['ids'];

        DB::transaction(function () use ($ids): void {
            foreach (array_values($ids) as $index => $id) {
                Portfolio::query()->whereKey($id)->update(['sort_order' => $index + 1]);
            }
        });

        return $this->index($request->merge(['search' => null, 'category_id' => null, 'status' => null]));
    }

    /**
     * @param  array<int, array{media_id: int, caption?: string|null}>  $gallery
     */
    private function syncGallery(Portfolio $portfolio, array $gallery): void
    {
        $portfolio->gallery()->sync(collect($gallery)->values()->mapWithKeys(fn (array $item, int $index) => [
            $item['media_id'] => ['caption' => $item['caption'] ?? null, 'sort_order' => $index + 1],
        ])->all());
    }
}
