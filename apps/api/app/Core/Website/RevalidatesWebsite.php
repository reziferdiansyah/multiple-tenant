<?php

namespace App\Core\Website;

use Illuminate\Database\Eloquent\Model;

/**
 * Konten yang tampil di website: setiap simpan atau hapus memicu revalidasi
 * halaman terkait (lihat websiteTags() pada model).
 *
 * @mixin Model
 */
trait RevalidatesWebsite
{
    public static function bootRevalidatesWebsite(): void
    {
        $notify = function (self $model): void {
            $tenantId = $model->getAttribute('tenant_id');

            if ($tenantId !== null) {
                app(WebsiteSync::class)->queue((int) $tenantId, $model->websiteTags());
            }
        };

        static::saved($notify);
        static::deleted($notify);
    }

    /**
     * Tag cache website yang perlu diperbarui saat model ini berubah.
     *
     * @return list<string>
     */
    abstract public function websiteTags(): array;
}
