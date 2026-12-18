<?php

namespace App\Core\Audit;

use App\Core\Tenancy\TenantContext;
use App\Models\AuditLog;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AuditLogger
{
    /** Atribut yang tidak pernah dicatat. */
    private const SENSITIVE = ['password', 'remember_token', 'key_hash'];

    public function __construct(
        private readonly TenantContext $context,
        private readonly Request $request,
    ) {}

    /**
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    public function log(string $action, ?Model $subject = null, array $old = [], array $new = [], ?int $tenantId = null): AuditLog
    {
        return AuditLog::create([
            'tenant_id' => $tenantId ?? $this->resolveTenantId($subject),
            'user_id' => $this->request->user()?->getKey(),
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'old_values' => $this->clean($old, $subject) ?: null,
            'new_values' => $this->clean($new, $subject) ?: null,
            'ip_address' => $this->request->ip(),
            'user_agent' => substr((string) $this->request->userAgent(), 0, 255) ?: null,
        ]);
    }

    private function resolveTenantId(?Model $subject): ?int
    {
        if ($subject instanceof Tenant) {
            return $subject->id;
        }

        $tenantId = $subject?->getAttribute('tenant_id');

        if ($tenantId !== null) {
            return (int) $tenantId;
        }

        return $this->context->check() ? $this->context->id() : null;
    }

    /**
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    private function clean(array $values, ?Model $subject): array
    {
        $exclude = array_merge(self::SENSITIVE, $subject?->getHidden() ?? [], ['created_at', 'updated_at']);

        return array_diff_key($values, array_flip($exclude));
    }
}
