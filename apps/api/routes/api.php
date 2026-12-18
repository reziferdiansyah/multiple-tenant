<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — prefix /api/v1 (lihat bootstrap/app.php)
|--------------------------------------------------------------------------
|
| /api/v1/backoffice/*  Backoffice (Sanctum SPA cookie + X-Tenant-Id)   — M1
| /api/v1/public/*      Tenant website (X-Tenant-Key)                   — M2
|
*/

Route::get('/health', fn () => response()->json([
    'status' => 'ok',
    'version' => 'v1',
]))->name('health');
