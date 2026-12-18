<?php

namespace App\Core\Website;

use App\Jobs\RevalidateTenantWebsite;
use App\Models\Tenant;
use App\Models\TenantSetting;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/**
 * Sinkron konten ke website tenant: setelah konten berubah, API memanggil endpoint
 * revalidate di website (Next.js) agar halaman terkait dibangun ulang tanpa deploy.
 *
 * Request: POST {url} dengan body {"tags": [...]} serta header
 * X-Revalidate-Timestamp dan X-Revalidate-Signature = sha256=HMAC("{timestamp}.{body}", secret).
 */
class WebsiteSync
{
    public const SETTING_KEY = 'website.revalidate';

    /** Tag yang berarti "semua halaman" (dipakai website pada setiap fetch). */
    public const ALL = 'tenant';

    /**
     * @return array{url: string|null, has_secret: bool, last_status: string|null, last_message: string|null, last_sent_at: string|null}
     */
    public function status(Tenant $tenant): array
    {
        $value = $this->value($tenant);

        return [
            'url' => $value['url'] ?? null,
            'has_secret' => isset($value['secret']),
            'last_status' => $value['last_status'] ?? null,
            'last_message' => $value['last_message'] ?? null,
            'last_sent_at' => $value['last_sent_at'] ?? null,
        ];
    }

    public function setUrl(Tenant $tenant, ?string $url): void
    {
        $this->write($tenant, ['url' => $url]);
    }

    /**
     * Buat secret baru; nilai asli hanya dikembalikan sekali.
     */
    public function rotateSecret(Tenant $tenant): string
    {
        $secret = 'whsec_'.Str::random(40);
        $this->write($tenant, ['secret' => Crypt::encryptString($secret)]);

        return $secret;
    }

    /**
     * Antrekan revalidasi; tidak melakukan apa-apa jika website belum disambungkan.
     *
     * @param  list<string>  $tags
     */
    public function queue(int $tenantId, array $tags): void
    {
        $tenant = Tenant::query()->find($tenantId);

        if ($tenant === null || ! $this->isConfigured($tenant) || $tags === []) {
            return;
        }

        RevalidateTenantWebsite::dispatch($tenantId, array_values(array_unique($tags)))->afterCommit();
    }

    public function isConfigured(Tenant $tenant): bool
    {
        $value = $this->value($tenant);

        return ! empty($value['url']) && ! empty($value['secret']);
    }

    /**
     * Kirim permintaan revalidasi sekarang dan catat hasilnya.
     *
     * @param  list<string>  $tags
     * @return array{ok: bool, message: string}
     */
    public function send(Tenant $tenant, array $tags): array
    {
        $value = $this->value($tenant);

        if (empty($value['url']) || empty($value['secret'])) {
            return $this->record($tenant, false, 'Website belum disambungkan: isi URL revalidate dan buat secret.');
        }

        $body = json_encode(['tags' => $tags], JSON_THROW_ON_ERROR);
        $timestamp = (string) now()->timestamp;
        $signature = hash_hmac('sha256', "{$timestamp}.{$body}", Crypt::decryptString($value['secret']));

        try {
            $response = Http::timeout(10)
                ->withHeaders([
                    'X-Revalidate-Timestamp' => $timestamp,
                    'X-Revalidate-Signature' => "sha256={$signature}",
                ])
                ->withBody($body, 'application/json')
                ->post($value['url']);
        } catch (Throwable $e) {
            return $this->record($tenant, false, 'Website tidak bisa dihubungi: '.Str::limit($e->getMessage(), 150));
        }

        return $response->successful()
            ? $this->record($tenant, true, 'Website diperbarui ('.implode(', ', $tags).').')
            : $this->record($tenant, false, "Website menjawab HTTP {$response->status()}.");
    }

    /**
     * @return array{ok: bool, message: string}
     */
    private function record(Tenant $tenant, bool $ok, string $message): array
    {
        $this->write($tenant, [
            'last_status' => $ok ? 'success' : 'failed',
            'last_message' => $message,
            'last_sent_at' => now()->toIso8601String(),
        ]);

        return ['ok' => $ok, 'message' => $message];
    }

    /**
     * @return array<string, mixed>
     */
    private function value(Tenant $tenant): array
    {
        return $tenant->settings()->where('setting_key', self::SETTING_KEY)->value('setting_value') ?? [];
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    private function write(Tenant $tenant, array $changes): void
    {
        /** @var TenantSetting $setting */
        $setting = $tenant->settings()->firstOrNew(['setting_key' => self::SETTING_KEY]);
        $setting->setting_value = [...($setting->setting_value ?? []), ...$changes];
        $setting->save();
    }
}
