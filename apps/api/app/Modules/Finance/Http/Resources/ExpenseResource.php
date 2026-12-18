<?php

namespace App\Modules\Finance\Http\Resources;

use App\Models\Expense;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Expense
 */
class ExpenseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'expense_number' => $this->expense_number,
            'expense_date' => $this->expense_date->toDateString(),
            'account_id' => $this->account_id,
            'account' => $this->whenLoaded('account', fn () => ['id' => $this->account->id, 'code' => $this->account->code, 'name' => $this->account->name]),
            'cash_account_id' => $this->cash_account_id,
            'cash_account' => $this->whenLoaded('cashAccount', fn () => ['id' => $this->cashAccount->id, 'name' => $this->cashAccount->name]),
            'project_id' => $this->project_id,
            'project' => $this->whenLoaded('project', fn () => $this->project ? [
                'id' => $this->project->id,
                'project_number' => $this->project->project_number,
                'name' => $this->project->name,
            ] : null),
            'amount' => $this->amount,
            'description' => $this->description,
            'paid_to' => $this->paid_to,
            'notes' => $this->notes,
            'attachment' => $this->whenLoaded('attachment', fn () => $this->attachment ? new FileResource($this->attachment) : null),
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
