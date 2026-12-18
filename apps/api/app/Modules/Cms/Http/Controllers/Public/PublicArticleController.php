<?php

namespace App\Modules\Cms\Http\Controllers\Public;

use App\Core\Seo\SeoResolver;
use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\ArticleCategory;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Artikel yang sudah tayang (jadwal sudah lewat), terbaru lebih dulu.
 */
class PublicArticleController extends Controller
{
    public function __construct(private readonly SeoResolver $seo) {}

    public function categories(): JsonResponse
    {
        $categories = ArticleCategory::query()
            ->withCount(['articles' => fn ($query) => $query->live()])
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $categories
                ->filter(fn (ArticleCategory $category) => $category->getAttribute('articles_count') > 0)
                ->map(fn (ArticleCategory $category) => [
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'count' => $category->getAttribute('articles_count'),
                ])->values(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $articles = Article::query()->live()
            ->with(['cover', 'category', 'tags', 'author'])
            ->when($request->query('category'), fn ($query, $slug) => $query->whereHas('category', fn ($q) => $q->where('slug', $slug)))
            ->when($request->query('tag'), fn ($query, $slug) => $query->whereHas('tags', fn ($q) => $q->where('slug', $slug)))
            ->latest('published_at')
            ->latest('id')
            ->paginate(min(max((int) $request->query('per_page', 9), 1), 50));

        return response()->json([
            'data' => collect($articles->items())->map(fn (Article $article) => $this->summary($article))->values(),
            'meta' => [
                'current_page' => $articles->currentPage(),
                'last_page' => $articles->lastPage(),
                'per_page' => $articles->perPage(),
                'total' => $articles->total(),
            ],
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $article = Article::query()->live()
            ->with(['cover', 'category', 'tags', 'author', 'seo.ogImage', 'seo.twitterImage'])
            ->where('slug', $slug)
            ->firstOrFail();

        $related = Article::query()->live()
            ->with(['cover', 'category', 'tags', 'author'])
            ->whereKeyNot($article->id)
            ->when($article->category_id, fn ($query, $id) => $query->where('category_id', $id))
            ->latest('published_at')
            ->limit(3)
            ->get();

        return response()->json([
            'data' => [
                ...$this->summary($article),
                'content' => $article->content,
                'seo' => $this->seo->resolve($article->seo, [
                    'title' => $article->title,
                    'description' => $article->excerpt,
                    'image' => $article->cover,
                    'path' => $article->seoPath(),
                    'schema_type' => 'Article',
                ]),
                'related' => $related->map(fn (Article $item) => $this->summary($item))->values(),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function summary(Article $article): array
    {
        return [
            'title' => $article->title,
            'slug' => $article->slug,
            'excerpt' => $article->excerpt,
            'cover' => $this->seo->image($article->cover),
            'category' => $article->category ? ['name' => $article->category->name, 'slug' => $article->category->slug] : null,
            'tags' => $article->tags->map(fn (Tag $tag) => ['name' => $tag->name, 'slug' => $tag->slug])->values(),
            'author' => $article->author?->name,
            'published_at' => $article->published_at?->toIso8601String(),
            'reading_minutes' => $article->reading_minutes,
            'path' => $article->seoPath(),
        ];
    }
}
