<?php

namespace App\Modules\Sales\Http\Controllers;

use App\Core\Numbering\DocumentNumberService;
use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Modules\Sales\Http\Requests\CustomerRequest;
use App\Modules\Sales\Http\Resources\CustomerResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));

        $customers = Customer::query()
            ->with('leadSource')
            ->when($search !== '', function ($query) use ($search): void {
                $digits = preg_replace('/\D/', '', $search);
                $query->where(function ($query) use ($search, $digits): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('company_name', 'like', "%{$search}%")
                        ->orWhere('customer_number', 'like', "%{$search}%");

                    // Cari nomor tanpa peduli spasi/tanda hubung, cukup potongan angkanya.
                    if (strlen((string) $digits) >= 4) {
                        $query->orWhere('phone', 'like', "%{$digits}%")
                            ->orWhere('whatsapp', 'like', "%{$digits}%")
                            ->orWhereRaw("REPLACE(REPLACE(REPLACE(COALESCE(phone, ''), ' ', ''), '-', ''), '+', '') LIKE ?", ["%{$digits}%"])
                            ->orWhereRaw("REPLACE(REPLACE(REPLACE(COALESCE(whatsapp, ''), ' ', ''), '-', ''), '+', '') LIKE ?", ["%{$digits}%"]);
                    }
                });
            })
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->when($request->query('lead_source_id'), fn ($query, $id) => $query->where('lead_source_id', $id))
            ->latest('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return CustomerResource::collection($customers);
    }

    public function show(Customer $customer): CustomerResource
    {
        return new CustomerResource($customer->load([
            'leadSource',
            'quotations' => fn ($query) => $query->latest('id')->limit(10),
            'projects' => fn ($query) => $query->latest('id')->limit(10),
        ])->loadCount(['quotations', 'projects']));
    }

    public function store(CustomerRequest $request, DocumentNumberService $numbers): JsonResponse
    {
        $customer = DB::transaction(fn () => Customer::create([
            ...$request->validated(),
            'customer_number' => $numbers->next('customer'),
            'created_by' => $request->user()?->id,
        ]));

        return $this->show($customer)->response()->setStatusCode(201);
    }

    public function update(CustomerRequest $request, Customer $customer): CustomerResource
    {
        $customer->update($request->validated());

        return $this->show($customer);
    }

    public function destroy(Customer $customer): Response|JsonResponse
    {
        if ($customer->quotations()->exists() || $customer->projects()->exists()) {
            return response()->json([
                'message' => 'Customer ini sudah punya penawaran atau proyek. Ubah statusnya menjadi Tidak aktif.',
            ], 422);
        }

        $customer->delete();

        return response()->noContent();
    }
}
