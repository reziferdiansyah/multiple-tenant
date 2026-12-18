<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Core\Numbering\DocumentNumberService;
use App\Enums\CustomerStatus;
use App\Enums\ProjectStatus;
use App\Enums\QuotationStatus;
use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use App\Models\Project;
use App\Models\Quotation;
use App\Modules\Sales\Actions\SaveQuotation;
use App\Modules\Sales\Http\Requests\QuotationRequest;
use App\Modules\Sales\Http\Resources\ProjectResource;
use App\Modules\Sales\Http\Resources\QuotationResource;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Alur: draf (bisa diubah) → terkirim → disetujui / ditolak. Terkirim lewat batas berlaku = kedaluwarsa.
 * Perubahan setelah terkirim dilakukan dengan duplikat menjadi draf baru.
 */
class QuotationController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));
        $status = $request->query('status');
        $today = now()->toDateString();

        $quotations = Quotation::query()
            ->with('customer')
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search): void {
                $query->where('quotation_number', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($query) => $query->where('name', 'like', "%{$search}%"));
            }))
            ->when($request->query('customer_id'), fn ($query, $id) => $query->where('customer_id', $id))
            ->when($request->query('date_from'), fn ($query, $date) => $query->whereDate('quotation_date', '>=', $date))
            ->when($request->query('date_to'), fn ($query, $date) => $query->whereDate('quotation_date', '<=', $date))
            ->when($status === 'expired', fn ($query) => $query->where('status', 'sent')->whereDate('valid_until', '<', $today))
            ->when($status === 'sent', fn ($query) => $query->where('status', 'sent')->where(fn ($query) => $query->whereNull('valid_until')->orWhereDate('valid_until', '>=', $today)))
            ->when(in_array($status, ['draft', 'approved', 'rejected'], true), fn ($query) => $query->where('status', $status))
            ->latest('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return QuotationResource::collection($quotations);
    }

    public function show(Quotation $quotation): QuotationResource
    {
        return new QuotationResource($quotation->load(['customer', 'items', 'project']));
    }

    public function store(QuotationRequest $request, SaveQuotation $save): JsonResponse
    {
        $quotation = $save->handle($request->validated(), userId: $request->user()?->id);

        return $this->show($quotation)->response()->setStatusCode(201);
    }

    public function update(QuotationRequest $request, Quotation $quotation, SaveQuotation $save): QuotationResource
    {
        $this->ensureDraft($quotation, 'diubah');

        return $this->show($save->handle($request->validated(), $quotation));
    }

    public function destroy(Quotation $quotation): Response
    {
        $this->ensureDraft($quotation, 'dihapus');
        $quotation->delete();

        return response()->noContent();
    }

    public function send(Quotation $quotation): QuotationResource
    {
        $this->ensureDraft($quotation, 'dikirim');
        $quotation->forceFill(['status' => QuotationStatus::Sent, 'sent_at' => now()])->save();

        return $this->show($quotation);
    }

    public function approve(Quotation $quotation): QuotationResource
    {
        $this->ensureAwaitingAnswer($quotation);

        DB::transaction(function () use ($quotation): void {
            $quotation->forceFill(['status' => QuotationStatus::Approved, 'approved_at' => now()])->save();

            // Penawaran disetujui berarti calon customer sudah menjadi customer.
            $customer = $quotation->customer;
            if (in_array($customer->status, [CustomerStatus::Lead, CustomerStatus::Prospect], true)) {
                $customer->update(['status' => CustomerStatus::Customer]);
            }
        });

        return $this->show($quotation);
    }

    public function reject(Quotation $quotation): QuotationResource
    {
        $this->ensureAwaitingAnswer($quotation);
        $quotation->forceFill(['status' => QuotationStatus::Rejected, 'rejected_at' => now()])->save();

        return $this->show($quotation);
    }

    /**
     * Salin menjadi draf baru (nomor baru, tanggal hari ini).
     */
    public function duplicate(Request $request, Quotation $quotation, SaveQuotation $save): JsonResponse
    {
        $quotation->load('items');
        $validDays = $quotation->valid_until?->diffInDays($quotation->quotation_date, absolute: true);

        $copy = $save->handle([
            'customer_id' => $quotation->customer_id,
            'title' => $quotation->title,
            'quotation_date' => now()->toDateString(),
            'valid_until' => $validDays !== null ? now()->addDays((int) $validDays)->toDateString() : null,
            'discount_type' => $quotation->discount_type->value,
            'discount_value' => $quotation->discount_value,
            'tax_rate' => $quotation->tax_rate,
            'notes' => $quotation->notes,
            'terms' => $quotation->terms,
            'items' => $quotation->items->map(fn ($item) => [
                'description' => $item->description,
                'quantity' => $item->quantity,
                'unit' => $item->unit,
                'unit_price' => $item->unit_price,
            ])->all(),
        ], userId: $request->user()?->id);

        return $this->show($copy)->response()->setStatusCode(201);
    }

    /**
     * Jadikan proyek: hanya penawaran disetujui, dan hanya sekali.
     */
    public function convert(Request $request, Quotation $quotation, DocumentNumberService $numbers): JsonResponse
    {
        if ($quotation->status !== QuotationStatus::Approved) {
            throw new HttpException(422, 'Hanya penawaran yang sudah disetujui yang bisa dijadikan proyek.');
        }

        $project = DB::transaction(function () use ($request, $quotation, $numbers): Project {
            // Kunci baris agar dua klik bersamaan tidak membuat dua proyek.
            Quotation::query()->whereKey($quotation->id)->lockForUpdate()->first();

            if (Project::query()->withTrashed()->where('quotation_id', $quotation->id)->exists()) {
                throw new HttpException(422, 'Penawaran ini sudah dijadikan proyek.');
            }

            return Project::create([
                'project_number' => $numbers->next('project'),
                'customer_id' => $quotation->customer_id,
                'quotation_id' => $quotation->id,
                'name' => $quotation->title,
                'status' => ProjectStatus::Approved,
                'contract_value' => $quotation->total,
                'created_by' => $request->user()?->id,
            ]);
        });

        return (new ProjectResource($project->load(['customer', 'quotation'])))->response()->setStatusCode(201);
    }

    public function pdf(Quotation $quotation): Response
    {
        $quotation->load(['customer', 'items']);
        $profile = CompanyProfile::query()->with('logo')->first();

        $logoPath = $profile?->logo ? Storage::disk($profile->logo->disk)->path($profile->logo->file_path) : null;

        return Pdf::loadView('pdf.quotation', [
            'quotation' => $quotation,
            'profile' => $profile,
            'companyName' => $profile->company_name ?? $quotation->tenant->name,
            'logoPath' => $logoPath && is_file($logoPath) ? $logoPath : null,
        ])->setPaper('a4')->download("{$quotation->quotation_number}.pdf");
    }

    private function ensureDraft(Quotation $quotation, string $action): void
    {
        if ($quotation->status !== QuotationStatus::Draft) {
            throw new HttpException(422, "Penawaran yang sudah dikirim tidak bisa {$action}. Duplikat menjadi draf baru untuk mengubahnya.");
        }
    }

    private function ensureAwaitingAnswer(Quotation $quotation): void
    {
        if ($quotation->status !== QuotationStatus::Sent) {
            throw new HttpException(422, 'Hanya penawaran berstatus Terkirim yang bisa disetujui atau ditolak.');
        }

        if ($quotation->isExpired()) {
            throw new HttpException(422, 'Penawaran sudah lewat masa berlaku. Duplikat menjadi draf baru lalu kirim ulang.');
        }
    }
}
