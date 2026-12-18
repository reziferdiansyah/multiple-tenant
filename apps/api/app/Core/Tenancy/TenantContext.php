<?php

namespace App\Core\Tenancy;

use App\Models\Tenant;

/**
 * Tenant aktif untuk request/job saat ini. Diisi oleh middleware
 * (Backoffice: X-Tenant-Id, Public API: X-Tenant-Key) atau secara eksplisit
 * di job/command. Didaftarkan sebagai scoped singleton.
 */
class TenantContext
{
    private ?Tenant $tenant = null;

    public function set(?Tenant $tenant): void
    {
        $this->tenant = $tenant;
    }

    public function check(): bool
    {
        return $this->tenant !== null;
    }

    public function get(): Tenant
    {
        return $this->tenant ?? throw new MissingTenantContextException;
    }

    public function id(): int
    {
        return $this->get()->id;
    }

    /**
     * Jalankan callback dalam konteks tenant tertentu, lalu kembalikan konteks sebelumnya.
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public function run(Tenant $tenant, callable $callback): mixed
    {
        $previous = $this->tenant;
        $this->tenant = $tenant;

        try {
            return $callback();
        } finally {
            $this->tenant = $previous;
        }
    }
}
