<?php

namespace App\Modules\Finance\Http\Controllers;

use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use App\Models\Invoice;
use App\Modules\Finance\Actions\SaveInvoice;
use App\Modules\Finance\Http\Requests\InvoiceRequest;
use App\Modules\Finance\Http\Resources\InvoiceResource;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Alur: draf (bisa diubah) → terbit → sebagian dibayar → lunas. Terbit tanpa pembayaran bisa dibatalkan.
 */
class InvoiceController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));
        $status = $request->query('status');
        $today = now()->toDateString();

        $invoices = Invoice::query()
            ->with(['customer', 'project'])
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search): void {
                $query->where('invoice_number', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($query) => $query->where('name', 'like', "%{$search}%"));
            }))
            ->when($request->query('customer_id'), fn ($query, $id) => $query->where('customer_id', $id))
            ->when($request->query('project_id'), fn ($query, $id) => $query->where('project_id', $id))
            ->when($request->query('date_from'), fn ($query, $date) => $query->whereDate('invoice_date', '>=', $date))
            ->when($request->query('date_to'), fn ($query, $date) => $query->whereDate('invoice_date', '<=', $date))
            ->when($status === 'unpaid', fn ($query) => $query->whereIn('status', ['issued', 'partial']))
            ->when($status === 'overdue', fn ($query) => $query->whereIn('status', ['issued', 'partial'])->whereDate('due_date', '<', $today))
            ->when(in_array($status, ['draft', 'issued', 'partial', 'paid', 'cancelled'], true), fn ($query) => $query->where('status', $status))
            ->latest('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return InvoiceResource::collection($invoices);
    }

    public function show(Invoice $invoice): InvoiceResource
    {
        return new InvoiceResource($invoice->load([
            'customer', 'project', 'items',
            'payments' => fn ($query) => $query->with(['cashAccount', 'incomeAccount', 'proof'])->orderBy('payment_date')->orderBy('id'),
        ]));
    }

    public function store(InvoiceRequest $request, SaveInvoice $save): JsonResponse
    {
        $invoice = $save->handle($request->validated(), userId: $request->user()?->id);

        return $this->show($invoice)->response()->setStatusCode(201);
    }

    public function update(InvoiceRequest $request, Invoice $invoice, SaveInvoice $save): InvoiceResource
    {
        $this->ensureDraft($invoice, 'diubah');

        return $this->show($save->handle($request->validated(), $invoice));
    }

    public function destroy(Invoice $invoice): Response
    {
        $this->ensureDraft($invoice, 'dihapus');
        $invoice->delete();

        return response()->noContent();
    }

    public function issue(Invoice $invoice): InvoiceResource
    {
        $this->ensureDraft($invoice, 'diterbitkan ulang');

        if (bccomp((string) $invoice->total, '0', 2) <= 0) {
            throw new HttpException(422, 'Total invoice masih Rp 0. Isi item tagihan sebelum menerbitkan.');
        }

        $invoice->forceFill(['status' => InvoiceStatus::Issued, 'issued_at' => now()])->save();

        return $this->show($invoice);
    }

    public function cancel(Request $request, Invoice $invoice): InvoiceResource
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:255']]);

        DB::transaction(function () use ($invoice, $data): void {
            $locked = Invoice::query()->whereKey($invoice->id)->lockForUpdate()->firstOrFail();

            if (! $locked->status->isPayable()) {
                throw new HttpException(422, 'Hanya invoice yang sudah terbit dan belum lunas yang bisa dibatalkan.');
            }

            if ($locked->payments()->exists()) {
                throw new HttpException(422, 'Invoice ini sudah punya pembayaran. Hapus pembayarannya dulu bila memang salah catat.');
            }

            $locked->forceFill([
                'status' => InvoiceStatus::Cancelled,
                'cancelled_at' => now(),
                'cancel_reason' => $data['reason'] ?? null,
            ])->save();
        });

        return $this->show($invoice->refresh());
    }

    public function pdf(Invoice $invoice): Response
    {
        $invoice->load(['customer', 'items', 'project']);
        $profile = CompanyProfile::query()->with('logo')->first();

        $logoPath = $profile?->logo ? Storage::disk($profile->logo->disk)->path($profile->logo->file_path) : null;

        return Pdf::loadView('pdf.invoice', [
            'invoice' => $invoice,
            'profile' => $profile,
            'companyName' => $profile->company_name ?? $invoice->tenant->name,
            'logoPath' => $logoPath && is_file($logoPath) ? $logoPath : null,
        ])->setPaper('a4')->download("{$invoice->invoice_number}.pdf");
    }

    private function ensureDraft(Invoice $invoice, string $action): void
    {
        if ($invoice->status !== InvoiceStatus::Draft) {
            throw new HttpException(422, "Invoice yang sudah terbit tidak bisa {$action}. Batalkan lalu buat invoice baru untuk mengoreksi.");
        }
    }
}
