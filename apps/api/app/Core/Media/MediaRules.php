<?php

namespace App\Core\Media;

use App\Core\Tenancy\TenantContext;
use Illuminate\Validation\Rules\Exists;

final class MediaRules
{
    /**
     * Media harus milik tenant aktif dan belum dihapus.
     */
    public static function exists(): Exists
    {
        return (new Exists('media', 'id'))
            ->where('tenant_id', app(TenantContext::class)->id())
            ->whereNull('deleted_at');
    }
}
