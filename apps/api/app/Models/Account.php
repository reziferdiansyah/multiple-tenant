<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Enums\AccountType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Akun pada daftar akun sederhana (COA). Diisi bawaan saat usaha dibuat; tenant boleh menambah.
 * Akun yang sudah dipakai transaksi tidak bisa dihapus, hanya dinonaktifkan.
 *
 * @property int $id
 * @property string|null $system_key
 * @property AccountType $type
 * @property string|null $code
 * @property string $name
 * @property string|null $description
 * @property string $opening_balance
 * @property bool $is_active
 * @property int $sort_order
 */
#[Fillable(['system_key', 'type', 'code', 'name', 'description', 'opening_balance', 'is_active', 'sort_order'])]
class Account extends Model
{
    use Auditable, BelongsToTenant;

    protected $attributes = ['opening_balance' => 0, 'is_active' => true];

    protected function casts(): array
    {
        return [
            'type' => AccountType::class,
            'opening_balance' => 'decimal:2',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /**
     * Pembayaran yang masuk ke akun kas/bank ini.
     *
     * @return HasMany<Payment, $this>
     */
    public function cashPayments(): HasMany
    {
        return $this->hasMany(Payment::class, 'cash_account_id');
    }

    /**
     * Pembayaran yang dicatat sebagai pendapatan ini.
     *
     * @return HasMany<Payment, $this>
     */
    public function incomePayments(): HasMany
    {
        return $this->hasMany(Payment::class, 'income_account_id');
    }

    /**
     * Pengeluaran dengan pos biaya ini.
     *
     * @return HasMany<Expense, $this>
     */
    public function expenses(): HasMany
    {
        return $this->hasMany(Expense::class, 'account_id');
    }

    /**
     * Pengeluaran yang dibayar dari akun kas/bank ini.
     *
     * @return HasMany<Expense, $this>
     */
    public function cashExpenses(): HasMany
    {
        return $this->hasMany(Expense::class, 'cash_account_id');
    }

    public function isUsed(): bool
    {
        return $this->cashPayments()->withTrashed()->exists()
            || $this->incomePayments()->withTrashed()->exists()
            || $this->expenses()->withTrashed()->exists()
            || $this->cashExpenses()->withTrashed()->exists();
    }
}
