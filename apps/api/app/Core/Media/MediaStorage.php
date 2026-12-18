<?php

namespace App\Core\Media;

use App\Core\Tenancy\TenantContext;
use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;

/**
 * Menyimpan file upload ke folder milik tenant: tenants/{tenant_id}/{YYYY}/{MM}/{uuid}.{ext}.
 */
class MediaStorage
{
    /** SVG sengaja tidak diizinkan: bisa berisi script dan disajikan dari domain API. */
    public const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'ico', 'pdf'];

    public const MAX_KILOBYTES = 10240;

    public function __construct(private readonly TenantContext $tenant) {}

    public function store(UploadedFile $file, string $disk = Media::PUBLIC_DISK, ?int $uploadedBy = null): Media
    {
        $extension = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension());
        $directory = sprintf('tenants/%d/%s', $this->tenant->id(), now()->format('Y/m'));
        $path = $file->storeAs($directory, Str::uuid().'.'.$extension, ['disk' => $disk]);

        [$width, $height] = $this->dimensions($file);

        return Media::create([
            'disk' => $disk,
            'file_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'file_path' => $path,
            'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
            'file_size' => $file->getSize(),
            'width' => $width,
            'height' => $height,
            'uploaded_by' => $uploadedBy,
        ]);
    }

    /**
     * @return array{0: int|null, 1: int|null}
     */
    private function dimensions(UploadedFile $file): array
    {
        if (! str_starts_with((string) $file->getMimeType(), 'image/')) {
            return [null, null];
        }

        $size = @getimagesize($file->getRealPath());

        return $size ? [$size[0], $size[1]] : [null, null];
    }
}
