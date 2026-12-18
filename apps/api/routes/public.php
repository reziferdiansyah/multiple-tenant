<?php

use App\Core\Tenancy\PublicTenantController;
use App\Modules\Cms\Http\Controllers\Public\PublicArticleController;
use App\Modules\Cms\Http\Controllers\Public\PublicCompanyProfileController;
use App\Modules\Cms\Http\Controllers\Public\PublicPortfolioController;
use App\Modules\Cms\Http\Controllers\Public\PublicSeoController;
use App\Modules\Cms\Http\Controllers\Public\PublicServiceController;
use App\Modules\Cms\Http\Controllers\Public\PublicSitemapController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public API — /api/v1/public (dibaca server website tenant)
|--------------------------------------------------------------------------
*/

Route::middleware(['tenant.public', 'throttle:public'])->group(function () {
    Route::get('tenant', PublicTenantController::class)->name('tenant');

    Route::get('company-profile', PublicCompanyProfileController::class)->middleware('public.module:company_profile')->name('company-profile');

    Route::middleware('public.module:services')->group(function () {
        Route::get('services', [PublicServiceController::class, 'index'])->name('services.index');
        Route::get('services/{slug}', [PublicServiceController::class, 'show'])->name('services.show');
    });

    Route::middleware('public.module:portfolio')->group(function () {
        Route::get('portfolio-categories', [PublicPortfolioController::class, 'categories'])->name('portfolio-categories.index');
        Route::get('portfolios', [PublicPortfolioController::class, 'index'])->name('portfolios.index');
        Route::get('portfolios/{slug}', [PublicPortfolioController::class, 'show'])->name('portfolios.show');
    });

    Route::middleware('public.module:articles')->group(function () {
        Route::get('article-categories', [PublicArticleController::class, 'categories'])->name('article-categories.index');
        Route::get('articles', [PublicArticleController::class, 'index'])->name('articles.index');
        Route::get('articles/{slug}', [PublicArticleController::class, 'show'])->name('articles.show');
    });

    Route::get('sitemap', [PublicSitemapController::class, 'json'])->name('sitemap');
    Route::get('sitemap.xml', [PublicSitemapController::class, 'xml'])->name('sitemap.xml');

    // SEO selalu tersedia: tanpa modul SEO, website tetap menerima nilai default.
    Route::get('seo/settings', [PublicSeoController::class, 'settings'])->name('seo.settings');
    Route::get('seo/pages/{pageKey}', [PublicSeoController::class, 'page'])->name('seo.pages.show');
});
