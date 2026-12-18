<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Core\Numbering\DocumentNumberService;
use App\Enums\ProjectStatus;
use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Modules\Sales\Http\Requests\ProjectRequest;
use App\Modules\Sales\Http\Resources\ProjectResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ProjectController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));

        $projects = Project::query()
            ->with('customer')
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search): void {
                $query->where('project_number', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhere('location', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($query) => $query->where('name', 'like', "%{$search}%"));
            }))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->when($request->query('customer_id'), fn ($query, $id) => $query->where('customer_id', $id))
            ->latest('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return ProjectResource::collection($projects);
    }

    public function show(Project $project): ProjectResource
    {
        return new ProjectResource($project->load(['customer', 'quotation']));
    }

    public function store(ProjectRequest $request, DocumentNumberService $numbers): JsonResponse
    {
        $project = DB::transaction(fn () => Project::create([
            ...$this->attributes($request->validated()),
            'project_number' => $numbers->next('project'),
            'created_by' => $request->user()?->id,
        ]));

        return $this->show($project)->response()->setStatusCode(201);
    }

    public function update(ProjectRequest $request, Project $project): ProjectResource
    {
        $data = $request->validated();

        // Proyek dari penawaran: customer mengikuti penawarannya.
        if ($project->quotation_id !== null) {
            unset($data['customer_id']);
        }

        $project->update($this->attributes($data, $project));

        return $this->show($project);
    }

    public function destroy(Project $project): Response
    {
        $project->delete();

        return response()->noContent();
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data, ?Project $project = null): array
    {
        if (array_key_exists('contract_value', $data)) {
            $data['contract_value'] ??= 0;
        }

        // Selesai tanpa tanggal selesai: isi hari ini.
        $status = $data['status'] ?? $project?->status->value;
        $actualEnd = array_key_exists('actual_end_date', $data) ? $data['actual_end_date'] : $project?->actual_end_date;
        if ($status === ProjectStatus::Completed->value && $actualEnd === null) {
            $data['actual_end_date'] = now()->toDateString();
        }

        return $data;
    }
}
