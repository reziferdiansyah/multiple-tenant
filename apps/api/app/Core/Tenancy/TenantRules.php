<?php

namespace App\Core\Tenancy;

use App\Enums\AccountType;
use Illuminate\Validation\Rules\Exists;

final class TenantRules
{
    /**
     * Baris harus milik tenant aktif (dan belum dihapus bila tabelnya soft delete).
     */
    public static function exists(string $table, bool $softDeletes = true): Exists
    {
        $rule = (new Exists($table, 'id'))->where('tenant_id', app(TenantContext::class)->id());

        return $softDeletes ? $rule->whereNull('deleted_at') : $rule;
    }

    /**
     * Akun milik tenant aktif dengan jenis tertentu (kas & bank, pendapatan, atau biaya).
     */
    public static function account(AccountType $type): Exists
    {
        return self::exists('accounts', softDeletes: false)->where('type', $type->value);
    }
}
