<?php

namespace App\Core\Numbering;

use App\Core\Tenancy\TenantContext;
use App\Models\DocumentSequence;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Penomoran dokumen per tenant, jenis dokumen, dan tahun.
 * Format: {PREFIX}-{YYYY}-{0001}. Prefix didefinisikan di config/documents.php.
 *
 * Aman untuk request paralel: baris sequence dikunci dengan SELECT ... FOR UPDATE
 * di dalam transaction. Panggil di dalam transaction yang sama dengan penyimpanan
 * dokumen agar nomor tidak terpakai bila penyimpanan gagal.
 */
class DocumentNumberService
{
    public function __construct(private readonly TenantContext $context) {}

    public function next(string $documentType, ?Carbon $date = null): string
    {
        $prefix = config("documents.prefixes.{$documentType}")
            ?? throw new InvalidArgumentException("Jenis dokumen [{$documentType}] tidak terdaftar.");

        $tenant = $this->context->get();
        $year = ($date ?? now())->copy()->setTimezone($tenant->timezone)->year;

        $number = DB::transaction(function () use ($tenant, $documentType, $year): int {
            $keys = ['tenant_id' => $tenant->id, 'document_type' => $documentType, 'document_year' => $year];

            // Buat baris bila belum ada; insertOrIgnore aman terhadap race pada unique key.
            DocumentSequence::query()->insertOrIgnore($keys + [
                'sequence_number' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $sequence = DocumentSequence::query()->where($keys)->lockForUpdate()->firstOrFail();
            $sequence->increment('sequence_number');

            return $sequence->sequence_number;
        });

        return sprintf('%s-%d-%04d', $prefix, $year, $number);
    }
}
