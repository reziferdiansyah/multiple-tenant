<?php

namespace App\Modules\Admin\Http\Controllers;

use App\Core\Website\WebsiteSync;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Sambungan revalidasi ke website tenant (Super Admin).
 */
class TenantWebsiteController extends Controller
{
    public function __construct(private readonly WebsiteSync $sync) {}

    public function show(Tenant $tenant): JsonResponse
    {
        return response()->json(['data' => $this->sync->status($tenant)]);
    }

    public function update(Request $request, Tenant $tenant): JsonResponse
    {
        $data = $request->validate([
            'url' => ['nullable', 'url:https,http', 'max:500'],
        ], ['url.url' => 'Isi URL lengkap, contoh: https://emodbor.com/api/revalidate']);

        $this->sync->setUrl($tenant, $data['url'] ?? null);

        return $this->show($tenant);
    }

    /**
     * Secret baru; tampil sekali, lalu disimpan terenkripsi.
     */
    public function rotateSecret(Tenant $tenant): JsonResponse
    {
        $secret = $this->sync->rotateSecret($tenant);

        return response()->json(['data' => $this->sync->status($tenant), 'meta' => ['plain_secret' => $secret]]);
    }

    /**
     * Kirim revalidasi semua halaman sekarang untuk menguji sambungan.
     */
    public function test(Tenant $tenant): JsonResponse
    {
        $result = $this->sync->send($tenant, [WebsiteSync::ALL]);

        return response()->json(['data' => $this->sync->status($tenant), 'meta' => $result], $result['ok'] ? 200 : 422);
    }
}
