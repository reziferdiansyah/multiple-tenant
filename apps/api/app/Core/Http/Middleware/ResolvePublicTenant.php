<?php

namespace App\Core\Http\Middleware;

use App\Core\Tenancy\TenantContext;
use App\Models\TenantApiKey;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Menentukan tenant untuk public API dari header X-Tenant-Key.
 * Website tenant memanggil API dari server (SSR/ISR), jadi domain request
 * tidak dapat dipakai untuk menentukan tenant.
 */
class ResolvePublicTenant
{
    public function __construct(private readonly TenantContext $context) {}

    public function handle(Request $request, Closure $next): Response
    {
        $plainKey = (string) $request->header('X-Tenant-Key');

        $apiKey = $plainKey === '' ? null : TenantApiKey::query()
            ->with('tenant')
            ->where('key_hash', TenantApiKey::hash($plainKey))
            ->whereNull('revoked_at')
            ->first();

        abort_if($apiKey === null || ! $apiKey->tenant->isActive(), 401, 'API key tidak valid.');

        // Hindari write di setiap request: perbarui paling sering tiap 5 menit.
        if ($apiKey->last_used_at === null || $apiKey->last_used_at->lt(now()->subMinutes(5))) {
            $apiKey->forceFill(['last_used_at' => now()])->saveQuietly();
        }

        $this->context->set($apiKey->tenant);

        return $next($request);
    }
}
