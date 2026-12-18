<?php

namespace App\Modules\Finance\Http\Controllers;

use App\Core\Media\MediaStorage;
use App\Core\Numbering\DocumentNumberService;
use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\Media;
use App\Modules\Finance\Http\Requests\ExpenseRequest;
use App\Modules\Finance\Http\Resources\ExpenseResource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Pengeluaran. Bisa difilter per proyek, pos biaya, akun kas, dan rentang tanggal.
 * Ubah dengan lampiran memakai POST + `_method=PATCH` (multipart).
 */
class ExpenseController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = $this->filtered($request);
        $total = (string) (clone $query)->sum('amount');

        $expenses = $query
            ->with(['account', 'cashAccount', 'project', 'attachment'])
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return ExpenseResource::collection($expenses)->additional(['summary' => ['total_amount' => bcadd($total, '0', 2)]]);
    }

    public function show(Expense $expense): ExpenseResource
    {
        return new ExpenseResource($expense->load(['account', 'cashAccount', 'project', 'attachment']));
    }

    public function store(ExpenseRequest $request, DocumentNumberService $numbers, MediaStorage $storage): JsonResponse
    {
        $expense = DB::transaction(function () use ($request, $numbers, $storage): Expense {
            $file = $request->file('attachment');

            return Expense::create([
                ...$this->attributes($request),
                'expense_number' => $numbers->next('expense'),
                'attachment_media_id' => $file ? $storage->store($file, Media::PRIVATE_DISK, $request->user()?->id)->id : null,
                'created_by' => $request->user()?->id,
            ]);
        });

        return $this->show($expense)->response()->setStatusCode(201);
    }

    public function update(ExpenseRequest $request, Expense $expense, MediaStorage $storage): ExpenseResource
    {
        DB::transaction(function () use ($request, $expense, $storage): void {
            $attributes = $this->attributes($request);

            if ($file = $request->file('attachment')) {
                $attributes['attachment_media_id'] = $storage->store($file, Media::PRIVATE_DISK, $request->user()?->id)->id;
            } elseif ($request->boolean('remove_attachment')) {
                $attributes['attachment_media_id'] = null;
            }

            $expense->update($attributes);
        });

        return $this->show($expense->refresh());
    }

    public function destroy(Expense $expense): Response
    {
        $expense->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function attributes(ExpenseRequest $request): array
    {
        return collect($request->validated())->except(['attachment', 'remove_attachment'])->all();
    }

    /**
     * @return Builder<Expense>
     */
    private function filtered(Request $request): Builder
    {
        $search = trim((string) $request->query('search'));

        return Expense::query()
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search): void {
                $query->where('expense_number', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('paid_to', 'like', "%{$search}%");
            }))
            ->when($request->query('account_id'), fn ($query, $id) => $query->where('account_id', $id))
            ->when($request->query('cash_account_id'), fn ($query, $id) => $query->where('cash_account_id', $id))
            ->when($request->query('project_id'), fn ($query, $id) => $query->where('project_id', $id))
            ->when($request->query('date_from'), fn ($query, $date) => $query->whereDate('expense_date', '>=', $date))
            ->when($request->query('date_to'), fn ($query, $date) => $query->whereDate('expense_date', '<=', $date));
    }
}
