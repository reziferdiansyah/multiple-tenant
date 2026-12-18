<?php

namespace App\Modules\Finance\Http\Controllers;

use App\Core\Tenancy\TenantContext;
use App\Enums\AccountType;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Modules\Finance\Http\Resources\AccountResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * Daftar akun sederhana: kas & bank, pendapatan, biaya.
 * Saldo akun kas & bank = saldo awal + pembayaran masuk − pengeluaran.
 */
class AccountController extends Controller
{
    /** Dibaca juga oleh form invoice, pembayaran, dan pengeluaran. */
    private const READERS = ['accounts.manage', 'invoices.view', 'payments.view', 'payments.create', 'expenses.view', 'expenses.create', 'reports.view'];

    public function index(): AnonymousResourceCollection
    {
        abort_unless(Gate::any(self::READERS), 403);

        $accounts = Account::query()
            ->withSum('cashPayments as money_in', 'amount')
            ->withSum('cashExpenses as money_out', 'amount')
            ->withCount(['cashPayments', 'incomePayments', 'expenses', 'cashExpenses'])
            ->orderByRaw("CASE type WHEN 'cash' THEN 1 WHEN 'income' THEN 2 ELSE 3 END")
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->each(function (Account $account): void {
                $account->setAttribute('usage_count', $account->getAttribute('cash_payments_count') + $account->getAttribute('income_payments_count')
                    + $account->getAttribute('expenses_count') + $account->getAttribute('cash_expenses_count'));

                if ($account->type === AccountType::Cash) {
                    $in = bcadd((string) $account->opening_balance, (string) ($account->getAttribute('money_in') ?? 0), 2);
                    $account->setAttribute('balance', bcsub($in, (string) ($account->getAttribute('money_out') ?? 0), 2));
                }
            });

        return AccountResource::collection($accounts);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::enum(AccountType::class)],
            ...$this->rules($request->string('type')->toString()),
        ]);

        $account = Account::create([
            ...$data,
            'opening_balance' => $data['type'] === AccountType::Cash->value ? ($data['opening_balance'] ?? 0) : 0,
            'sort_order' => (int) Account::query()->where('type', $data['type'])->max('sort_order') + 1,
        ]);

        return (new AccountResource($account))->response()->setStatusCode(201);
    }

    public function update(Request $request, Account $account): AccountResource
    {
        $rules = $this->rules($account->type->value, $account);
        $rules['name'][0] = 'sometimes';

        $data = $request->validate([...$rules, 'is_active' => ['sometimes', 'boolean']]);
        if ($account->type !== AccountType::Cash) {
            unset($data['opening_balance']);
        }

        $account->update($data);

        return new AccountResource($account);
    }

    public function destroy(Account $account): Response|JsonResponse
    {
        if ($account->system_key !== null) {
            return response()->json(['message' => "\"{$account->name}\" adalah akun bawaan. Nonaktifkan saja bila tidak dipakai."], 422);
        }

        if ($account->isUsed()) {
            return response()->json(['message' => "\"{$account->name}\" sudah dipakai transaksi. Nonaktifkan saja agar tidak muncul di pilihan."], 422);
        }

        $account->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, list<mixed>>
     */
    private function rules(string $type, ?Account $ignore = null): array
    {
        $tenantId = app(TenantContext::class)->id();

        return [
            'name' => [
                'required', 'string', 'max:100',
                Rule::unique('accounts', 'name')->where('tenant_id', $tenantId)->where('type', $type)->ignore($ignore?->id),
            ],
            'code' => [
                'nullable', 'string', 'max:20', 'regex:/^[0-9A-Za-z.\-]+$/',
                Rule::unique('accounts', 'code')->where('tenant_id', $tenantId)->ignore($ignore?->id),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'opening_balance' => ['nullable', 'numeric', 'min:-9999999999999', 'max:9999999999999'],
        ];
    }
}
