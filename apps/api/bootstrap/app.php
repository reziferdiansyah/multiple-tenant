<?php

use App\Core\Http\Middleware\EnsureActiveUser;
use App\Core\Http\Middleware\EnsureSuperAdmin;
use App\Core\Http\Middleware\ResolveBackofficeTenant;
use App\Core\Http\Middleware\ResolvePublicTenant;
use App\Modules\Cms\Http\Middleware\EnsurePublicModule;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api/v1',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Sanctum SPA cookie authentication untuk Backoffice.
        $middleware->statefulApi();

        // API tidak punya halaman login: tamu selalu mendapat 401 JSON, bukan redirect.
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : '/');

        $middleware->alias([
            'tenant' => ResolveBackofficeTenant::class,
            'tenant.public' => ResolvePublicTenant::class,
            'super-admin' => EnsureSuperAdmin::class,
            'user.active' => EnsureActiveUser::class,
            'public.module' => EnsurePublicModule::class,
        ]);

        // Tenant context harus terisi sebelum route model binding,
        // agar model ber-BelongsToTenant ({role}) di-resolve di dalam tenant aktif.
        $middleware->prependToPriorityList(SubstituteBindings::class, ResolveBackofficeTenant::class);
        $middleware->prependToPriorityList(SubstituteBindings::class, ResolvePublicTenant::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
