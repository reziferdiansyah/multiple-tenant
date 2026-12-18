<?php

namespace App\Modules\Finance\Http\Controllers;

use App\Core\Media\MediaStorage;
use App\Core\Numbering\DocumentNumberService;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Media;
use App\Models\Payment;
use App\Modules\Finance\Http\Requests\PaymentRequest;
use App\Modules\Finance\Http\Resources\PaymentResource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Pembayaran invoice. Status invoice (sebagian/lunas) mengikuti total pembayaran.
 */
class PaymentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = $this->filtered($request);
        $total = (string) (clone $query)->sum('amount');

        $payments = $query
            ->with(['invoice.customer', 'cashAccount', 'proof'])
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return PaymentResource::collection($payments)->additional(['summary' => ['total_amount' => bcadd($total, '0', 2)]]);
    }

    public function store(PaymentRequest $request, DocumentNumberService $numbers, MediaStorage $storage): JsonResponse
    {
        $data = $request->validated();

        $payment = DB::transaction(function () use ($request, $data, $numbers, $storage): Payment {
            // Kunci invoice agar dua pembayaran bersamaan tidak melewati sisa tagihan.
            $invoice = Invoice::query()->whereKey($data['invoice_id'])->lockForUpdate()->firstOrFail();

            if (! $invoice->status->isPayable()) {
                throw new HttpException(422, match ($invoice->status->value) {
                    'draft' => 'Terbitkan invoice dulu sebelum mencatat pembayaran.',
                    'paid' => 'Invoice ini sudah lunas.',
                    default => 'Invoice yang dibatalkan tidak bisa menerima pembayaran.',
                });
            }

            $balance = $invoice->balance();
            if (bccomp((string) $data['amount'], $balance, 2) > 0) {
                throw new HttpException(422, 'Jumlah pembayaran melebihi sisa tagihan (Rp '.number_format((float) $balance, 0, ',', '.').').');
            }

            $proof = $request->file('proof');

            $payment = Payment::create([
                ...collect($data)->except('proof')->all(),
                'payment_number' => $numbers->next('payment'),
                'proof_media_id' => $proof ? $storage->store($proof, Media::PRIVATE_DISK, $request->user()?->id)->id : null,
                'created_by' => $request->user()?->id,
            ]);

            $invoice->syncPayments();

            return $payment;
        });

        return (new PaymentResource($payment->load(['invoice.customer', 'cashAccount', 'incomeAccount', 'proof'])))
            ->response()->setStatusCode(201);
    }

    public function destroy(Payment $payment): Response
    {
        DB::transaction(function () use ($payment): void {
            $invoice = Invoice::query()->whereKey($payment->invoice_id)->lockForUpdate()->firstOrFail();
            $payment->delete();
            $invoice->syncPayments();
        });

        return response()->noContent();
    }

    /**
     * @return Builder<Payment>
     */
    private function filtered(Request $request): Builder
    {
        $search = trim((string) $request->query('search'));

        return Payment::query()
            ->when($search !== '', fn ($query) => $query->where(function ($query) use ($search): void {
                $query->where('payment_number', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%")
                    ->orWhereHas('invoice', fn ($query) => $query->where('invoice_number', 'like', "%{$search}%")
                        ->orWhereHas('customer', fn ($query) => $query->where('name', 'like', "%{$search}%")));
            }))
            ->when($request->query('invoice_id'), fn ($query, $id) => $query->where('invoice_id', $id))
            ->when($request->query('method'), fn ($query, $method) => $query->where('method', $method))
            ->when($request->query('cash_account_id'), fn ($query, $id) => $query->where('cash_account_id', $id))
            ->when($request->query('date_from'), fn ($query, $date) => $query->whereDate('payment_date', '>=', $date))
            ->when($request->query('date_to'), fn ($query, $date) => $query->whereDate('payment_date', '<=', $date));
    }
}
