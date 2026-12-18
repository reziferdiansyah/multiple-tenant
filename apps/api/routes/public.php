<?php

use App\Core\Tenancy\PublicTenantController;
use App\Modules\Cms\Http\Controllers\Public\PublicCompanyProfileController;
use App\Modules\Cms\Http\Controllers\Public\PublicSeoController;
use App\Modules\Cms\Http\Controllers\Public\PublicServiceController;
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

    // SEO selalu tersedia: tanpa modul SEO, website tetap menerima nilai default.
    Route::get('seo/settings', [PublicSeoController::class, 'settings'])->name('seo.settings');
    Route::get('seo/pages/{pageKey}', [PublicSeoController::class, 'page'])->name('seo.pages.show');
});
