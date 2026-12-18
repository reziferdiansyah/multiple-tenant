<?php

namespace App\Providers;

use App\Core\Access\AccessResolver;
use App\Core\Seo\SeoResolver;
use App\Core\Tenancy\TenantContext;
use App\Models\Article;
use App\Models\Portfolio;
use App\Models\Service;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Scoped: di-reset setiap request/job (aman untuk Octane dan queue worker).
        $this->app->scoped(TenantContext::class);
        $this->app->scoped(AccessResolver::class);
        $this->app->scoped(SeoResolver::class);
    }

    public function boot(): void
    {
        // Nama stabil untuk seoable_type (tidak bergantung pada nama class).
        Relation::morphMap([
            'service' => Service::class,
            'portfolio' => Portfolio::class,
            'article' => Article::class,
        ]);

        Model::preventLazyLoading(! $this->app->isProduction());

        $this->configureAuthorization();
        $this->configureRateLimiting();
    }

    /**
     * Ability berformat `<resource>.<action>` (contoh: users.view) adalah permission
     * tenant: diizinkan bila modulnya aktif dan role user memilikinya.
     * Super Admin diizinkan untuk semua ability.
     */
    private function configureAuthorization(): void
    {
        Gate::before(function (User $user, string $ability): ?bool {
            if ($user->is_super_admin) {
                return true;
            }

            if (! str_contains($ability, '.')) {
                return null;
            }

            $context = $this->app->make(TenantContext::class);

            if (! $context->check()) {
                return false;
            }

            return $this->app->make(AccessResolver::class)->for($user, $context->get())->can($ability);
        });
    }

    private function configureRateLimiting(): void
    {
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(5)
            ->by(strtolower((string) $request->input('email')).'|'.$request->ip()));

        RateLimiter::for('backoffice', fn (Request $request) => Limit::perMinute(120)
            ->by($request->user()?->id ?: $request->ip()));

        RateLimiter::for('public', fn (Request $request) => Limit::perMinute(300)
            ->by((string) $request->header('X-Tenant-Key') ?: $request->ip()));
    }
}
