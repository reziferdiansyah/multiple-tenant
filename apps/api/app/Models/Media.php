<?php

namespace App\Models;

use App\Core\Audit\Auditable;
use App\Core\Tenancy\BelongsToTenant;
use App\Core\Website\RevalidatesWebsite;
use App\Core\Website\WebsiteSync;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/**
 * File milik tenant. Disk `public` untuk konten website, `private` untuk
 * dokumen sensitif (bukti bayar, kwitansi) yang hanya bisa dibuka lewat signed URL.
 *
 * @property int $id
 * @property int $tenant_id
 * @property string $disk
 * @property string $file_name
 * @property string $file_path
 * @property string $mime_type
 * @property int $file_size
 * @property int|null $width
 * @property int|null $height
 * @property string|null $alt_text
 */
#[Fillable(['disk', 'file_name', 'file_path', 'mime_type', 'file_size', 'width', 'height', 'alt_text', 'uploaded_by'])]
class Media extends Model
{
    use Auditable, BelongsToTenant, RevalidatesWebsite, SoftDeletes;

    public const PUBLIC_DISK = 'public';

    public const PRIVATE_DISK = 'private';

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
        ];
    }

    public function isImage(): bool
    {
        return str_starts_with($this->mime_type, 'image/');
    }

    /**
     * URL file: langsung untuk disk publik, signed URL 30 menit untuk disk privat.
     */
    public function url(): string
    {
        if ($this->disk === self::PUBLIC_DISK) {
            return Storage::disk(self::PUBLIC_DISK)->url($this->file_path);
        }

        return URL::temporarySignedRoute('files.show', now()->addMinutes(30), ['media' => $this->id]);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    /**
     * @return list<string>
     */
    public function websiteTags(): array
    {
        // Upload baru belum dipakai di halaman mana pun; ubah/hapus bisa memengaruhi semua halaman.
        return $this->wasRecentlyCreated ? [] : [WebsiteSync::ALL];
    }
}
