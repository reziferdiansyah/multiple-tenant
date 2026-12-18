<?php

namespace App\Core\Tenancy;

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
}
