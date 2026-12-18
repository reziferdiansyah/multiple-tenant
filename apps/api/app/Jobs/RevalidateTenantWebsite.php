<?php

namespace App\Jobs;

use App\Core\Website\WebsiteSync;
use App\Models\Tenant;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use RuntimeException;

/**
 * Memanggil endpoint revalidate website tenant. Perubahan beruntun dengan tag yang sama
 * dalam beberapa detik digabung (ShouldBeUnique) agar website tidak dibanjiri request.
 */
class RevalidateTenantWebsite implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 60];

    public int $uniqueFor = 5;

    /**
     * @param  list<string>  $tags
     */
    public function __construct(public int $tenantId, public array $tags) {}

    public function uniqueId(): string
    {
        $tags = $this->tags;
        sort($tags);

        return $this->tenantId.':'.implode(',', $tags);
    }

    public function handle(WebsiteSync $sync): void
    {
        $tenant = Tenant::query()->find($this->tenantId);

        if ($tenant === null) {
            return;
        }

        $result = $sync->send($tenant, $this->tags);

        if (! $result['ok']) {
            // Dicoba ulang sesuai $backoff; status terakhir tetap terlihat di Backoffice.
            throw new RuntimeException($result['message']);
        }
    }
}
