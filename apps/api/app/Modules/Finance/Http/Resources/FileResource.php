<?php

namespace App\Modules\Finance\Http\Resources;

use App\Models\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Lampiran privat (bukti bayar, nota). URL berupa signed URL berumur pendek.
 *
 * @mixin Media
 */
class FileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'file_name' => $this->file_name,
            'mime_type' => $this->mime_type,
            'file_size' => $this->file_size,
            'is_image' => $this->isImage(),
            'url' => $this->url(),
        ];
    }
}
