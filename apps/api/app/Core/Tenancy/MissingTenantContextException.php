<?php

namespace App\Core\Tenancy;

use RuntimeException;

/**
 * Dilempar ketika model milik tenant diakses tanpa tenant context.
 * Sengaja gagal keras: lebih aman daripada diam-diam mengembalikan data semua tenant.
 */
class MissingTenantContextException extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('Tenant context belum diatur.');
    }
}
