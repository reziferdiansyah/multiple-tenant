<?php

namespace App\Modules\Access\Actions;

use App\Core\Audit\AuditLogger;
use App\Models\TenantUser;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UpdateMember
{
    public function __construct(
        private readonly OwnerGuard $ownerGuard,
        private readonly AuditLogger $audit,
    ) {}

    /**
     * @param  array{role_ids?: list<int>, status?: string}  $data
     */
    public function handle(TenantUser $membership, array $data, User $actor): TenantUser
    {
        if ($membership->user_id === $actor->id && ! $actor->is_super_admin) {
            throw ValidationException::withMessages(['member' => 'Anda tidak dapat mengubah role atau status keanggotaan sendiri.']);
        }

        $touchesOwner = $this->ownerGuard->isActiveOwner($membership)
            || (isset($data['role_ids']) && $this->ownerGuard->includesOwnerRole($data['role_ids']));

        if ($touchesOwner) {
            $this->ownerGuard->ensureActorIsOwner($actor, $membership->tenant_id);
        }

        return DB::transaction(function () use ($membership, $data): TenantUser {
            // Cek owner terakhir sebelum perubahan role atau status diterapkan.
            if ($this->ownerGuard->isActiveOwner($membership)) {
                $keepsOwner = ! isset($data['role_ids']) || $this->ownerGuard->includesOwnerRole($data['role_ids']);
                $staysActive = ($data['status'] ?? $membership->status->value) === 'active';

                if (! $keepsOwner || ! $staysActive) {
                    $this->ownerGuard->ensureNotLastOwner($membership);
                }
            }

            if (isset($data['role_ids'])) {
                $before = $membership->roles()->pluck('roles.id')->sort()->values()->all();
                $membership->roles()->sync($data['role_ids']);
                $after = $membership->roles()->pluck('roles.id')->sort()->values()->all();

                if ($before !== $after) {
                    $this->audit->log('roles.synced', $membership, ['role_ids' => $before], ['role_ids' => $after]);
                }
            }

            if (isset($data['status'])) {
                $membership->update(['status' => $data['status']]);
            }

            return $membership;
        });
    }
}
