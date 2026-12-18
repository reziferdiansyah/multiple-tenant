<?php

namespace App\Modules\Cms\Http\Controllers\Public;

use App\Core\Seo\SeoResolver;
use App\Http\Controllers\Controller;
use App\Models\Service;
use Illuminate\Http\JsonResponse;

/**
 * Layanan yang sudah dipublikasikan, sesuai urutan tampil.
 */
class PublicServiceController extends Controller
{
    public function __construct(private readonly SeoResolver $seo) {}

    public function index(): JsonResponse
    {
        $services = Service::query()->published()->with('image')->orderBy('sort_order')->orderBy('id')->get();

        return response()->json([
            'data' => $services->map(fn (Service $service) => $this->summary($service))->values(),
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $service = Service::query()->published()
            ->with(['image', 'seo.ogImage', 'seo.twitterImage'])
            ->where('slug', $slug)
            ->firstOrFail();

        return response()->json([
            'data' => [
                ...$this->summary($service),
                'description' => $service->description,
                'seo' => $this->seo->resolve($service->seo, [
                    'title' => $service->name,
                    'description' => $service->short_description,
                    'image' => $service->image,
                    'path' => $service->seoPath(),
                    'schema_type' => 'Service',
                ]),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function summary(Service $service): array
    {
        return [
            'name' => $service->name,
            'slug' => $service->slug,
            'short_description' => $service->short_description,
            'image' => $this->seo->image($service->image),
            'price' => $service->price,
            'price_label' => $service->price_label,
            'path' => $service->seoPath(),
        ];
    }
}
