<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Tenancy\TenantScope;
use App\Http\Controllers\Controller;
use App\Models\Media;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * GET /api/v1/files/{media} — file privat lewat signed URL (middleware `signed`).
 * Tanda tangan URL sudah mengikat id media, jadi tidak butuh tenant context.
 */
class FileController extends Controller
{
    public function __invoke(int $media): StreamedResponse
    {
        $file = Media::withoutGlobalScope(TenantScope::class)->findOrFail($media);

        abort_unless(Storage::disk($file->disk)->exists($file->file_path), 404);

        return Storage::disk($file->disk)->response($file->file_path, $file->file_name, [
            'Cache-Control' => 'private, max-age=600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
