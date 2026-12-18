<?php

use App\Core\Tenancy\PublicTenantController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public API — /api/v1/public (dibaca server website tenant)
|--------------------------------------------------------------------------
*/

Route::middleware(['tenant.public', 'throttle:public'])->group(function () {
    Route::get('tenant', PublicTenantController::class)->name('tenant');
});
