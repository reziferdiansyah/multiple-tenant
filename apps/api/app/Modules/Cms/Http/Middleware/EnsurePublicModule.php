<?php

namespace App\Modules\Cms\Http\Middleware;

use App\Core\Tenancy\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Endpoint publik suatu modul hanya tersedia jika modul aktif untuk tenant.
 * Pemakaian: ->middleware('public.module:services')
 */
class EnsurePublicModule
{
    public function __construct(private readonly TenantContext $context) {}

    public function handle(Request $request, Closure $next, string $module): Response
    {
        abort_unless($this->context->get()->hasModule($module), 404, 'Fitur ini belum aktif untuk website ini.');

        return $next($request);
    }
}
