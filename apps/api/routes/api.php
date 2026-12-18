<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — prefix /api/v1 (lihat bootstrap/app.php)
|--------------------------------------------------------------------------
|
| /api/v1/backoffice/*  Backoffice (Sanctum SPA cookie + X-Tenant-Id)
| /api/v1/public/*      Tenant website (X-Tenant-Key)
|
*/

Route::get('/health', fn () => response()->json([
    'status' => 'ok',
    'version' => 'v1',
]))->name('health');

Route::prefix('backoffice')->name('backoffice.')->group(base_path('routes/backoffice.php'));

Route::prefix('public')->name('public.')->group(base_path('routes/public.php'));
