<?php

namespace App\Modules\Cms\Http\Controllers\Public;

use App\Core\Seo\SeoResolver;
use App\Http\Controllers\Controller;
use App\Models\Media;
use App\Models\Portfolio;
use App\Models\PortfolioCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Portofolio yang sudah tayang, sesuai urutan di Backoffice.
 */
class PublicPortfolioController extends Controller
{
    public function __construct(private readonly SeoResolver $seo) {}

    public function categories(): JsonResponse
    {
        $categories = PortfolioCategory::query()
            ->withCount(['portfolios' => fn ($query) => $query->published()])
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $categories
                ->filter(fn (PortfolioCategory $category) => $category->getAttribute('portfolios_count') > 0)
                ->map(fn (PortfolioCategory $category) => [
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'count' => $category->getAttribute('portfolios_count'),
                ])->values(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $portfolios = Portfolio::query()->published()
            ->with(['cover', 'category'])
            ->when($request->query('category'), fn ($query, $slug) => $query->whereHas('category', fn ($q) => $q->where('slug', $slug)))
            ->when($request->boolean('featured'), fn ($query) => $query->where('is_featured', true))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return response()->json(['data' => $portfolios->map(fn (Portfolio $portfolio) => $this->summary($portfolio))->values()]);
    }

    public function show(string $slug): JsonResponse
    {
        $portfolio = Portfolio::query()->published()
            ->with(['cover', 'category', 'gallery', 'seo.ogImage', 'seo.twitterImage'])
            ->where('slug', $slug)
            ->firstOrFail();

        return response()->json([
            'data' => [
                ...$this->summary($portfolio),
                'description' => $portfolio->description,
                'gallery' => $portfolio->gallery->map(fn (Media $media) => [
                    ...($this->seo->image($media) ?? []),
                    'caption' => $media->getRelationValue('pivot')?->caption,
                ])->values(),
                'seo' => $this->seo->resolve($portfolio->seo, [
                    'title' => $portfolio->title,
                    'description' => $portfolio->summary,
                    'image' => $portfolio->cover,
                    'path' => $portfolio->seoPath(),
                    'schema_type' => 'CreativeWork',
                ]),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function summary(Portfolio $portfolio): array
    {
        return [
            'title' => $portfolio->title,
            'slug' => $portfolio->slug,
            'summary' => $portfolio->summary,
            'category' => $portfolio->category ? ['name' => $portfolio->category->name, 'slug' => $portfolio->category->slug] : null,
            'client_name' => $portfolio->client_name,
            'location' => $portfolio->location,
            'completed_at' => $portfolio->completed_at?->toDateString(),
            'cover' => $this->seo->image($portfolio->cover),
            'is_featured' => $portfolio->is_featured,
            'path' => $portfolio->seoPath(),
        ];
    }
}
