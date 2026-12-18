<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Pengeluaran (uang keluar), dicatat ke pos biaya dan dibayar dari akun kas/bank.
 *
 * @property int $id
 * @property string $expense_number
 * @property Carbon $expense_date
 * @property int $account_id
 * @property int $cash_account_id
 * @property int|null $project_id
 * @property string $amount
 * @property string $description
 * @property string|null $paid_to
 * @property int|null $attachment_media_id
 * @property string|null $notes
 * @property Carbon $created_at
 * @property-read Account $account
 * @property-read Account $cashAccount
 * @property-read Project|null $project
 * @property-read Media|null $attachment
 */
#[Fillable(['expense_number', 'expense_date', 'account_id', 'cash_account_id', 'project_id', 'amount', 'description', 'paid_to', 'attachment_media_id', 'notes', 'created_by'])]
class Expense extends Model
{
    use Auditable, BelongsToTenant, SoftDeletes;

    protected function casts(): array
    {
        return [
            'expense_date' => 'date',
            'amount' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function cashAccount(): BelongsTo
    {
        return $this->belongsTo(Account::class, 'cash_account_id');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withTrashed();
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function attachment(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'attachment_media_id');
    }
}
