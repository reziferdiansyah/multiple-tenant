<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Core\Content\UniqueSlug;
use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\LeadSource;
use App\Modules\Sales\Http\Resources\LeadSourceResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Sumber lead tenant. Yang sudah dipakai customer tidak bisa dihapus, hanya dinonaktifkan.
 */
class LeadSourceController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return LeadSourceResource::collection(
            LeadSource::query()->withCount('customers')->orderBy('sort_order')->orderBy('id')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules());

        $source = LeadSource::create([
            'name' => $data['name'],
            'slug' => UniqueSlug::make(LeadSource::query(), $data['name'], 'sumber'),
            'sort_order' => (int) LeadSource::query()->max('sort_order') + 1,
        ]);

        return (new LeadSourceResource($source->loadCount('customers')))->response()->setStatusCode(201);
    }

    public function update(Request $request, LeadSource $leadSource): LeadSourceResource
    {
        $rules = $this->rules($leadSource);
        $rules['name'][0] = 'sometimes';

        $leadSource->update($request->validate([...$rules, 'is_active' => ['sometimes', 'boolean']]));

        return new LeadSourceResource($leadSource->loadCount('customers'));
    }

    public function destroy(LeadSource $leadSource): Response|JsonResponse
    {
        if ($leadSource->customers()->withTrashed()->exists()) {
            return response()->json([
                'message' => "Sumber \"{$leadSource->name}\" sudah dipakai customer. Nonaktifkan saja agar tidak muncul di pilihan.",
            ], 422);
        }

        $leadSource->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, list<mixed>>
     */
    private function rules(?LeadSource $ignore = null): array
    {
        return [
            'name' => [
                'required', 'string', 'max:100',
                Rule::unique('lead_sources', 'name')->where('tenant_id', app(TenantContext::class)->id())->ignore($ignore?->id),
            ],
        ];
    }
}
