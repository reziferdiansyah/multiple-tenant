<?php

namespace App\Core\Http\Middleware;

use App\Core\Access\AccessResolver;
use App\Core\Tenancy\TenantContext;
use App\Models\Tenant;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Menentukan tenant aktif Backoffice dari header X-Tenant-Id.
 * Header hanya menunjuk tenant; hak akses selalu divalidasi terhadap keanggotaan aktif.
 */
class ResolveBackofficeTenant
{
    public function __construct(
        private readonly TenantContext $context,
        private readonly AccessResolver $access,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $tenantId = (string) $request->header('X-Tenant-Id');

        abort_unless(ctype_digit($tenantId), 403, 'Header X-Tenant-Id wajib diisi.');

        /** @var User $user */
        $user = $request->user();
        $tenant = Tenant::find((int) $tenantId);

        abort_if($tenant === null, 403, 'Anda tidak memiliki akses ke tenant ini.');

        if (! $user->is_super_admin) {
            abort_unless($user->membershipFor($tenant) !== null, 403, 'Anda tidak memiliki akses ke tenant ini.');
            abort_unless($tenant->isActive(), 403, 'Tenant sedang dinonaktifkan.');
        }

        $this->context->set($tenant);
        $this->access->flush();

        return $next($request);
    }
}
