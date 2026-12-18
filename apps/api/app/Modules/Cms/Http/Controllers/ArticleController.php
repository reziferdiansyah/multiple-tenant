<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Content\HtmlCleaner;
use App\Core\Content\UniqueSlug;
use App\Enums\PublishStatus;
use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Tag;
use App\Modules\Cms\Http\Requests\ArticleRequest;
use App\Modules\Cms\Http\Resources\ArticleResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

/**
 * Artikel tenant aktif. Menayangkan (atau menjadwalkan) butuh izin articles.publish,
 * sehingga penulis bisa menyiapkan draf untuk diperiksa Owner.
 */
class ArticleController extends Controller
{
    public function __construct(private readonly HtmlCleaner $cleaner) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));
        $status = $request->query('status');

        $articles = Article::query()
            ->with(['cover', 'category', 'author', 'tags'])
            ->when($search !== '', fn ($query) => $query->where('title', 'like', "%{$search}%"))
            ->when($request->query('category_id'), fn ($query, $id) => $query->where('category_id', $id))
            ->when($status === 'draft', fn ($query) => $query->where('status', PublishStatus::Draft))
            ->when($status === 'scheduled', fn ($query) => $query->where('status', PublishStatus::Published)->where('published_at', '>', now()))
            ->when($status === 'published', fn ($query) => $query->live())
            ->orderByRaw('published_at is null desc')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return ArticleResource::collection($articles);
    }

    public function show(Article $article): ArticleResource
    {
        return new ArticleResource($article->load(['cover', 'category', 'author', 'tags', 'seo.ogImage', 'seo.twitterImage']));
    }

    public function store(ArticleRequest $request): JsonResponse
    {
        $data = $request->validated();
        $this->authorizePublishing($data, null);

        $article = DB::transaction(function () use ($data, $request): Article {
            $article = Article::create([
                ...$this->attributes($data),
                'slug' => $data['slug'] ?? UniqueSlug::make(Article::withTrashed(), $data['title'], 'artikel'),
                'author_id' => $request->user()?->id,
            ]);
            $this->syncTags($article, $data['tags'] ?? []);
            $article->saveSeo($data['seo'] ?? null);

            return $article;
        });

        return $this->show($article)->response()->setStatusCode(201);
    }

    public function update(ArticleRequest $request, Article $article): ArticleResource
    {
        $data = $request->validated();
        $this->authorizePublishing($data, $article);

        DB::transaction(function () use ($article, $data): void {
            $attributes = $this->attributes($data, $article);

            if (array_key_exists('slug', $data) && blank($data['slug'])) {
                $attributes['slug'] = UniqueSlug::make(Article::withTrashed(), $data['title'] ?? $article->title, 'artikel', $article->id);
            }

            $article->update($attributes);

            if (array_key_exists('tags', $data)) {
                $this->syncTags($article, $data['tags'] ?? []);
            }

            $article->saveSeo($data['seo'] ?? null);
        });

        return $this->show($article->refresh());
    }

    public function destroy(Article $article): Response
    {
        $article->delete();

        return response()->noContent();
    }

    /**
     * Daftar tag untuk saran isian.
     */
    public function tags(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search'));

        $tags = Tag::query()
            ->withCount('articles')
            ->when($search !== '', fn ($query) => $query->where('name', 'like', "%{$search}%"))
            ->orderByDesc('articles_count')
            ->orderBy('name')
            ->limit(30)
            ->get();

        return response()->json(['data' => $tags->map(fn (Tag $tag) => ['name' => $tag->name, 'count' => $tag->getAttribute('articles_count')])]);
    }

    /**
     * Menayangkan, menjadwalkan, atau mengubah jadwal artikel yang tayang butuh articles.publish.
     *
     * @param  array<string, mixed>  $data
     */
    private function authorizePublishing(array $data, ?Article $article): void
    {
        $wantsPublished = ($data['status'] ?? $article?->status->value) === PublishStatus::Published->value;
        $wasPublished = $article?->status === PublishStatus::Published;
        $changesSchedule = $wasPublished && array_key_exists('published_at', $data)
            && ! $article->published_at?->equalTo($data['published_at'] ?? null);

        if (($wantsPublished && ! $wasPublished) || ($wasPublished && ! $wantsPublished) || $changesSchedule) {
            abort_unless(Gate::allows('articles.publish'), 403, 'Anda belum punya izin menayangkan artikel. Simpan sebagai draf, lalu minta Owner menayangkannya.');
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data, ?Article $article = null): array
    {
        $attributes = Arr::except($data, ['seo', 'tags', 'slug']);

        if (array_key_exists('slug', $data) && filled($data['slug'])) {
            $attributes['slug'] = $data['slug'];
        }

        if (array_key_exists('content', $data)) {
            $attributes['content'] = $this->cleaner->clean($data['content']);
            $attributes['reading_minutes'] = $this->cleaner->readingMinutes($attributes['content']);
        }

        $status = $data['status'] ?? $article?->status->value;
        $publishedAt = array_key_exists('published_at', $data) ? $data['published_at'] : $article?->published_at;

        // Tayang tanpa tanggal berarti tayang sekarang.
        if ($status === PublishStatus::Published->value && blank($publishedAt)) {
            $attributes['published_at'] = now();
        }

        return $attributes;
    }

    /**
     * @param  array<int, string>  $names
     */
    private function syncTags(Article $article, array $names): void
    {
        $ids = collect($names)
            ->map(fn (string $name) => trim(preg_replace('/\s+/', ' ', $name) ?? ''))
            ->filter(fn (string $name) => Str::slug($name) !== '')
            ->unique(fn (string $name) => Str::slug($name))
            ->map(fn (string $name) => Tag::query()->firstOrCreate(['slug' => Str::slug($name)], ['name' => $name])->id);

        $article->tags()->sync($ids->values()->all());
    }
}
