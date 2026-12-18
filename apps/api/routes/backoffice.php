<?php

use App\Core\Auth\AuthController;
use App\Core\Auth\ContextController;
use App\Modules\Access\Http\Controllers\MemberController;
use App\Modules\Access\Http\Controllers\PermissionController;
use App\Modules\Access\Http\Controllers\RoleController;
use App\Modules\Admin\Http\Controllers\TenantApiKeyController;
use App\Modules\Admin\Http\Controllers\TenantController;
use App\Modules\Admin\Http\Controllers\TenantDomainController;
use App\Modules\Admin\Http\Controllers\TenantModuleController;
use App\Modules\Admin\Http\Controllers\TenantWebsiteController;
use App\Modules\Cms\Http\Controllers\ArticleCategoryController;
use App\Modules\Cms\Http\Controllers\ArticleController;
use App\Modules\Cms\Http\Controllers\CompanyProfileController;
use App\Modules\Cms\Http\Controllers\MediaController;
use App\Modules\Cms\Http\Controllers\PortfolioCategoryController;
use App\Modules\Cms\Http\Controllers\PortfolioController;
use App\Modules\Cms\Http\Controllers\SeoController;
use App\Modules\Cms\Http\Controllers\ServiceController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Backoffice API — /api/v1/backoffice
|--------------------------------------------------------------------------
*/

Route::post('auth/login', [AuthController::class, 'login'])
    ->middleware('throttle:login')
    ->name('auth.login');

Route::middleware(['auth:sanctum', 'user.active', 'throttle:backoffice'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('me', [AuthController::class, 'me'])->name('me');

    /*
    | Super Admin — kelola platform (tanpa tenant context).
    */
    Route::middleware('super-admin')->prefix('admin')->name('admin.')->scopeBindings()->group(function () {
        Route::apiResource('tenants', TenantController::class)->except('destroy');

        Route::get('tenants/{tenant}/domains', [TenantDomainController::class, 'index'])->name('tenants.domains.index');
        Route::post('tenants/{tenant}/domains', [TenantDomainController::class, 'store'])->name('tenants.domains.store');
        Route::post('tenants/{tenant}/domains/{domain}/primary', [TenantDomainController::class, 'makePrimary'])->name('tenants.domains.primary');
        Route::delete('tenants/{tenant}/domains/{domain}', [TenantDomainController::class, 'destroy'])->name('tenants.domains.destroy');

        Route::get('tenants/{tenant}/modules', [TenantModuleController::class, 'index'])->name('tenants.modules.index');
        Route::put('tenants/{tenant}/modules', [TenantModuleController::class, 'update'])->name('tenants.modules.update');

        Route::get('tenants/{tenant}/website', [TenantWebsiteController::class, 'show'])->name('tenants.website.show');
        Route::put('tenants/{tenant}/website', [TenantWebsiteController::class, 'update'])->name('tenants.website.update');
        Route::post('tenants/{tenant}/website/secret', [TenantWebsiteController::class, 'rotateSecret'])->name('tenants.website.secret');
        Route::post('tenants/{tenant}/website/test', [TenantWebsiteController::class, 'test'])->name('tenants.website.test');

        Route::get('tenants/{tenant}/api-keys', [TenantApiKeyController::class, 'index'])->name('tenants.api-keys.index');
        Route::post('tenants/{tenant}/api-keys', [TenantApiKeyController::class, 'store'])->name('tenants.api-keys.store');
        Route::delete('tenants/{tenant}/api-keys/{apiKey}', [TenantApiKeyController::class, 'destroy'])->name('tenants.api-keys.destroy');
    });

    /*
    | Tenant — membutuhkan header X-Tenant-Id (keanggotaan aktif divalidasi).
    | Ability `<resource>.<action>` dicek lewat Gate (modul aktif + permission).
    */
    Route::middleware('tenant')->group(function () {
        Route::get('context', ContextController::class)->name('context');

        Route::get('permissions', PermissionController::class)->middleware('can:roles.view')->name('permissions.index');

        Route::get('members', [MemberController::class, 'index'])->middleware('can:users.view')->name('members.index');
        Route::post('members', [MemberController::class, 'store'])->middleware('can:users.create')->name('members.store');
        Route::get('members/{member}', [MemberController::class, 'show'])->middleware('can:users.view')->whereNumber('member')->name('members.show');
        Route::patch('members/{member}', [MemberController::class, 'update'])->middleware('can:users.update')->whereNumber('member')->name('members.update');
        Route::delete('members/{member}', [MemberController::class, 'destroy'])->middleware('can:users.delete')->whereNumber('member')->name('members.destroy');

        Route::get('roles', [RoleController::class, 'index'])->middleware('can:roles.view')->name('roles.index');
        Route::post('roles', [RoleController::class, 'store'])->middleware('can:roles.create')->name('roles.store');
        Route::get('roles/{role}', [RoleController::class, 'show'])->middleware('can:roles.view')->name('roles.show');
        Route::patch('roles/{role}', [RoleController::class, 'update'])->middleware('can:roles.update')->name('roles.update');
        Route::delete('roles/{role}', [RoleController::class, 'destroy'])->middleware('can:roles.delete')->name('roles.destroy');

        // M2 — Website (CMS & SEO)
        Route::get('media', [MediaController::class, 'index'])->middleware('can:media.view')->name('media.index');
        Route::post('media', [MediaController::class, 'store'])->middleware('can:media.upload')->name('media.store');
        Route::patch('media/{media}', [MediaController::class, 'update'])->middleware('can:media.update')->name('media.update');
        Route::delete('media/{media}', [MediaController::class, 'destroy'])->middleware('can:media.delete')->name('media.destroy');

        Route::get('company-profile', [CompanyProfileController::class, 'show'])->middleware('can:company_profile.view')->name('company-profile.show');
        Route::put('company-profile', [CompanyProfileController::class, 'update'])->middleware('can:company_profile.update')->name('company-profile.update');

        Route::post('services/reorder', [ServiceController::class, 'reorder'])->middleware('can:services.update')->name('services.reorder');
        Route::get('services', [ServiceController::class, 'index'])->middleware('can:services.view')->name('services.index');
        Route::post('services', [ServiceController::class, 'store'])->middleware('can:services.create')->name('services.store');
        Route::get('services/{service}', [ServiceController::class, 'show'])->middleware('can:services.view')->name('services.show');
        Route::patch('services/{service}', [ServiceController::class, 'update'])->middleware('can:services.update')->name('services.update');
        Route::delete('services/{service}', [ServiceController::class, 'destroy'])->middleware('can:services.delete')->name('services.destroy');

        Route::get('portfolio-categories', [PortfolioCategoryController::class, 'index'])->middleware('can:portfolio.view')->name('portfolio-categories.index');
        Route::post('portfolio-categories', [PortfolioCategoryController::class, 'store'])->middleware('can:portfolio.update')->name('portfolio-categories.store');
        Route::patch('portfolio-categories/{category}', [PortfolioCategoryController::class, 'update'])->middleware('can:portfolio.update')->whereNumber('category')->name('portfolio-categories.update');
        Route::delete('portfolio-categories/{category}', [PortfolioCategoryController::class, 'destroy'])->middleware('can:portfolio.update')->whereNumber('category')->name('portfolio-categories.destroy');

        Route::post('portfolios/reorder', [PortfolioController::class, 'reorder'])->middleware('can:portfolio.update')->name('portfolios.reorder');
        Route::get('portfolios', [PortfolioController::class, 'index'])->middleware('can:portfolio.view')->name('portfolios.index');
        Route::post('portfolios', [PortfolioController::class, 'store'])->middleware('can:portfolio.create')->name('portfolios.store');
        Route::get('portfolios/{portfolio}', [PortfolioController::class, 'show'])->middleware('can:portfolio.view')->name('portfolios.show');
        Route::patch('portfolios/{portfolio}', [PortfolioController::class, 'update'])->middleware('can:portfolio.update')->name('portfolios.update');
        Route::delete('portfolios/{portfolio}', [PortfolioController::class, 'destroy'])->middleware('can:portfolio.delete')->name('portfolios.destroy');

        Route::get('article-categories', [ArticleCategoryController::class, 'index'])->middleware('can:articles.view')->name('article-categories.index');
        Route::post('article-categories', [ArticleCategoryController::class, 'store'])->middleware('can:articles.update')->name('article-categories.store');
        Route::patch('article-categories/{category}', [ArticleCategoryController::class, 'update'])->middleware('can:articles.update')->whereNumber('category')->name('article-categories.update');
        Route::delete('article-categories/{category}', [ArticleCategoryController::class, 'destroy'])->middleware('can:articles.update')->whereNumber('category')->name('article-categories.destroy');

        Route::get('article-tags', [ArticleController::class, 'tags'])->middleware('can:articles.view')->name('article-tags.index');
        Route::get('articles', [ArticleController::class, 'index'])->middleware('can:articles.view')->name('articles.index');
        Route::post('articles', [ArticleController::class, 'store'])->middleware('can:articles.create')->name('articles.store');
        Route::get('articles/{article}', [ArticleController::class, 'show'])->middleware('can:articles.view')->name('articles.show');
        Route::patch('articles/{article}', [ArticleController::class, 'update'])->middleware('can:articles.update')->name('articles.update');
        Route::delete('articles/{article}', [ArticleController::class, 'destroy'])->middleware('can:articles.delete')->name('articles.destroy');

        Route::get('seo/sitemap', [SeoController::class, 'sitemap'])->middleware('can:seo.view')->name('seo.sitemap');
        Route::get('seo/settings', [SeoController::class, 'settings'])->middleware('can:seo.view')->name('seo.settings');
        Route::put('seo/settings', [SeoController::class, 'updateSettings'])->middleware('can:seo.update')->name('seo.settings.update');
        Route::get('seo/pages', [SeoController::class, 'pages'])->middleware('can:seo.view')->name('seo.pages.index');
        Route::get('seo/pages/{pageKey}', [SeoController::class, 'page'])->middleware('can:seo.view')->name('seo.pages.show');
        Route::put('seo/pages/{pageKey}', [SeoController::class, 'updatePage'])->middleware('can:seo.update')->name('seo.pages.update');
    });
});
