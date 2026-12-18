<?php

namespace App\Modules\Dashboard\Http\Controllers;

use App\Enums\AccountType;
use App\Enums\CustomerStatus;
use App\Enums\ProjectStatus;
use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\LeadSource;
use App\Models\Payment;
use App\Models\Project;
use App\Models\Quotation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Ringkasan Beranda. Setiap bagian hanya dikirim bila modulnya aktif dan user punya izinnya.
 * Semua angka dihitung langsung dengan query agregat (belum ada tabel ringkasan).
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $months = max(3, min((int) $request->query('months', 6), 12));

        return response()->json(['data' => array_filter([
            'sales' => Gate::allows('customers.view') ? $this->sales() : null,
            'projects' => Gate::allows('projects.view') ? $this->projects() : null,
            'finance' => Gate::allows('reports.view') ? $this->finance($months) : null,
            'profitability' => Gate::allows('reports.view') ? $this->profitability() : null,
            'lead_sources' => Gate::allows('customers.view') ? $this->leadSources() : null,
        ], fn ($section) => $section !== null)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function sales(): array
    {
        $byStatus = Customer::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');
        $today = now()->toDateString();

        $waiting = Quotation::query()
            ->where('status', 'sent')
            ->where(fn ($query) => $query->whereNull('valid_until')->orWhereDate('valid_until', '>=', $today));

        return [
            'customers' => (int) ($byStatus[CustomerStatus::Customer->value] ?? 0),
            'open_leads' => (int) (($byStatus[CustomerStatus::Lead->value] ?? 0) + ($byStatus[CustomerStatus::Prospect->value] ?? 0)),
            'new_this_month' => Customer::query()->where('created_at', '>=', now()->startOfMonth())->count(),
            'quotations_waiting' => (clone $waiting)->count(),
            'quotations_waiting_value' => $this->money((clone $waiting)->sum('total')),
        ];
    }

    /**
     * @return array<string, int>
     */
    private function projects(): array
    {
        $byStatus = Project::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return [
            'upcoming' => (int) ($byStatus[ProjectStatus::Approved->value] ?? 0),
            'in_progress' => (int) ($byStatus[ProjectStatus::InProgress->value] ?? 0),
            'on_hold' => (int) ($byStatus[ProjectStatus::OnHold->value] ?? 0),
            'completed' => (int) ($byStatus[ProjectStatus::Completed->value] ?? 0),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function finance(int $months): array
    {
        $today = now()->toDateString();
        $unpaid = Invoice::query()->whereIn('status', ['issued', 'partial']);
        $overdue = (clone $unpaid)->whereDate('due_date', '<', $today);

        $start = now()->startOfMonth()->subMonths($months - 1);
        $cashIn = $this->monthly(Payment::query(), 'payment_date', $start);
        $cashOut = $this->monthly(Expense::query(), 'expense_date', $start);

        $cashflow = [];
        for ($month = $start->copy(); $month->lte(now()); $month->addMonth()) {
            $key = $month->format('Y-m');
            $in = $this->money($cashIn[$key] ?? 0);
            $out = $this->money($cashOut[$key] ?? 0);
            $cashflow[] = ['month' => $key, 'in' => $in, 'out' => $out, 'net' => bcsub($in, $out, 2)];
        }

        $accounts = Account::query()
            ->where('type', AccountType::Cash)
            ->withSum('cashPayments as money_in', 'amount')
            ->withSum('cashExpenses as money_out', 'amount')
            ->orderBy('sort_order')
            ->get()
            ->filter(fn (Account $account) => $account->is_active || $this->balanceOf($account) !== '0.00')
            ->map(fn (Account $account) => ['id' => $account->id, 'name' => $account->name, 'balance' => $this->balanceOf($account)])
            ->values();

        $monthStart = now()->startOfMonth()->toDateString();
        $topExpenses = Expense::query()
            ->join('accounts', 'accounts.id', '=', 'expenses.account_id')
            ->whereDate('expense_date', '>=', $monthStart)
            ->groupBy('accounts.id', 'accounts.name')
            ->orderByDesc(DB::raw('SUM(expenses.amount)'))
            ->limit(5)
            ->get([DB::raw('accounts.id as id'), DB::raw('accounts.name as name'), DB::raw('SUM(expenses.amount) as total')])
            ->map(fn ($row) => ['id' => (int) $row->getAttribute('id'), 'name' => $row->getAttribute('name'), 'total' => $this->money($row->getAttribute('total'))]);

        $outstanding = (clone $unpaid)->selectRaw('COUNT(*) as count, COALESCE(SUM(total - paid_amount), 0) as amount')->first();
        $late = (clone $overdue)->selectRaw('COUNT(*) as count, COALESCE(SUM(total - paid_amount), 0) as amount')->first();

        return [
            'outstanding' => ['count' => (int) $outstanding?->getAttribute('count'), 'amount' => $this->money($outstanding?->getAttribute('amount'))],
            'overdue' => ['count' => (int) $late?->getAttribute('count'), 'amount' => $this->money($late?->getAttribute('amount'))],
            'cash_accounts' => $accounts,
            'cash_total' => $accounts->reduce(fn (string $carry, array $account) => bcadd($carry, $account['balance'], 2), '0.00'),
            'cashflow' => $cashflow,
            'top_expenses_this_month' => $topExpenses,
            'due_soon' => (clone $unpaid)
                ->with('customer')
                ->orderByRaw('due_date IS NULL')
                ->orderBy('due_date')
                ->limit(5)
                ->get()
                ->map(fn (Invoice $invoice) => [
                    'id' => $invoice->id,
                    'invoice_number' => $invoice->invoice_number,
                    'customer' => $invoice->customer->name,
                    'due_date' => $invoice->due_date?->toDateString(),
                    'balance' => $invoice->balance(),
                    'is_overdue' => $invoice->isOverdue(),
                ]),
        ];
    }

    /**
     * Laba kotor proyek = nilai kontrak − total pengeluaran proyek. 10 proyek aktif/selesai terbaru.
     *
     * @return list<array<string, mixed>>
     */
    private function profitability(): array
    {
        return Project::query()
            ->whereIn('status', [ProjectStatus::Approved, ProjectStatus::InProgress, ProjectStatus::OnHold, ProjectStatus::Completed])
            ->with('customer')
            ->withSum('expenses as expense_total', 'amount')
            ->withSum(['invoices as invoiced_total' => fn ($query) => $query->whereNotIn('status', ['draft', 'cancelled'])], 'total')
            ->withSum(['invoices as paid_total' => fn ($query) => $query->whereNotIn('status', ['draft', 'cancelled'])], 'paid_amount')
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(function (Project $project): array {
                $contract = $this->money($project->contract_value);
                $expense = $this->money($project->getAttribute('expense_total'));
                $profit = bcsub($contract, $expense, 2);

                return [
                    'id' => $project->id,
                    'project_number' => $project->project_number,
                    'name' => $project->name,
                    'customer' => $project->customer->name,
                    'status' => $project->status->value,
                    'contract_value' => $contract,
                    'invoiced' => $this->money($project->getAttribute('invoiced_total')),
                    'paid' => $this->money($project->getAttribute('paid_total')),
                    'expenses' => $expense,
                    'profit' => $profit,
                    'margin' => bccomp($contract, '0', 2) > 0 ? round((float) bcdiv(bcmul($profit, '100', 4), $contract, 4), 1) : null,
                ];
            })
            ->all();
    }

    /**
     * Jumlah customer per sumber lead dan berapa yang sudah jadi customer.
     *
     * @return list<array<string, mixed>>
     */
    private function leadSources(): array
    {
        return LeadSource::query()
            ->withCount([
                'customers as leads',
                'customers as converted' => fn ($query) => $query->whereNotNull('converted_at'),
            ])
            ->orderBy('sort_order')
            ->get()
            ->filter(fn (LeadSource $source) => $source->getAttribute('leads') > 0)
            ->sortByDesc(fn (LeadSource $source) => $source->getAttribute('leads'))
            ->map(fn (LeadSource $source) => [
                'id' => $source->id,
                'name' => $source->name,
                'leads' => (int) $source->getAttribute('leads'),
                'converted' => (int) $source->getAttribute('converted'),
                'rate' => round($source->getAttribute('converted') / $source->getAttribute('leads') * 100, 1),
            ])
            ->values()
            ->all();
    }

    /**
     * Jumlah per bulan (YYYY-MM) sejak $start.
     *
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @return array<string, string>
     */
    private function monthly(Builder $query, string $column, Carbon $start): array
    {
        $month = match (DB::connection()->getDriverName()) {
            'sqlite' => "strftime('%Y-%m', {$column})",
            'pgsql' => "to_char({$column}, 'YYYY-MM')",
            default => "DATE_FORMAT({$column}, '%Y-%m')",
        };

        return $query
            ->whereDate($column, '>=', $start->toDateString())
            ->selectRaw("{$month} as month, SUM(amount) as total")
            ->groupBy(DB::raw($month))
            ->pluck('total', 'month')
            ->map(fn ($total) => (string) $total)
            ->all();
    }

    private function balanceOf(Account $account): string
    {
        $in = bcadd($this->money($account->opening_balance), $this->money($account->getAttribute('money_in')), 2);

        return bcsub($in, $this->money($account->getAttribute('money_out')), 2);
    }

    private function money(mixed $value): string
    {
        return bcadd((string) ($value ?? 0), '0', 2);
    }
}
