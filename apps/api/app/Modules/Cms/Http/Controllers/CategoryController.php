<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Content\UniqueSlug;
use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\ArticleCategory;
use App\Models\PortfolioCategory;
use App\Modules\Cms\Http\Resources\CategoryResource;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Kategori portofolio dan artikel memakai alur yang sama; subclass menentukan model dan tabelnya.
 *
 * @template TModel of PortfolioCategory|ArticleCategory
 */
abstract class CategoryController extends Controller
{
    /**
     * @return class-string<TModel>
     */
    abstract protected function model(): string;

    /** Relasi konten di model kategori (untuk hitungan dan pengecekan). */
    abstract protected function itemsRelation(): string;

    public function index(): AnonymousResourceCollection
    {
        $categories = $this->model()::query()
            ->withCount([$this->itemsRelation().' as items_count'])
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return CategoryResource::collection($categories);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $model = $this->model();

        $category = $model::create([
            'name' => $data['name'],
            'slug' => UniqueSlug::make($model::query(), $data['name'], 'kategori'),
            'sort_order' => (int) $model::query()->max('sort_order') + 1,
        ]);

        return (new CategoryResource($category))->response()->setStatusCode(201);
    }

    public function update(Request $request, int $category): CategoryResource
    {
        $model = $this->find($category);
        $data = $this->validated($request, $model);

        $model->update([
            'name' => $data['name'],
            'slug' => UniqueSlug::make($this->model()::query(), $data['name'], 'kategori', $model->id),
        ]);

        return new CategoryResource($model);
    }

    /**
     * Konten di kategori ini tidak ikut terhapus; kategorinya menjadi kosong.
     */
    public function destroy(int $category): Response
    {
        $this->find($category)->delete();

        return response()->noContent();
    }

    /**
     * @return TModel
     */
    private function find(int $id): Model
    {
        return $this->model()::query()->findOrFail($id);
    }

    /**
     * @return array{name: string}
     */
    private function validated(Request $request, ?Model $ignore = null): array
    {
        $table = (new ($this->model()))->getTable();

        /** @var array{name: string} */
        return $request->validate([
            'name' => [
                'required', 'string', 'max:100',
                Rule::unique($table, 'name')->where('tenant_id', app(TenantContext::class)->id())->ignore($ignore?->getKey()),
            ],
        ], ['name.unique' => 'Kategori dengan nama ini sudah ada.']);
    }
}
