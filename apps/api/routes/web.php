<?php

use Illuminate\Support\Facades\Route;

/*
| Aplikasi ini hanya API (Backoffice dan website tenant memanggil /api/v1/*).
| Halaman root cukup menjelaskan itu, tanpa halaman bawaan Laravel.
*/
Route::get('/', fn () => response()->json([
    'name' => config('app.name'),
    'type' => 'api',
    'health' => url('/api/v1/health'),
]));
