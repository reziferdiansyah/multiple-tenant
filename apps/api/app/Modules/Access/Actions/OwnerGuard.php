<?php

namespace App\Modules\Access\Actions;

use App\Enums\MembershipStatus;
use App\Models\Role;
use App\Models\TenantUser;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Validation\ValidationException;

/**
 * Mencegah tenant kehilangan owner aktif terakhir.
 */
class OwnerGuard
{
    /**
     * @param  list<int>  $roleIds  role milik tenant aktif
     */
    public function includesOwnerRole(array $roleIds): bool
    {
        return Role::query()->whereIn('id', $roleIds)->where('slug', Role::OWNER)->exists();
    }

    /**
     * Hanya Owner (atau Super Admin) yang boleh memberi, mencabut, atau mengubah keanggotaan Owner.
     */
    public function ensureActorIsOwner(User $actor, int $tenantId): void
    {
        if ($actor->is_super_admin) {
            return;
        }

        $actorIsOwner = TenantUser::query()
            ->where('tenant_id', $tenantId)
            ->where('user_id', $actor->id)
            ->where('status', MembershipStatus::Active)
            ->whereHas('roles', fn ($query) => $query->where('roles.slug', Role::OWNER))
            ->exists();

        if (! $actorIsOwner) {
            throw new AuthorizationException('Hanya Owner yang dapat mengelola anggota dengan role Owner.');
        }
    }

    public function isActiveOwner(TenantUser $membership): bool
    {
        return $membership->isActive()
            && $membership->roles()->where('roles.slug', Role::OWNER)->exists();
    }

    public function ensureNotLastOwner(TenantUser $membership): void
    {
        if (! $this->isActiveOwner($membership)) {
            return;
        }

        $otherOwners = TenantUser::query()
            ->where('tenant_id', $membership->tenant_id)
            ->whereKeyNot($membership->id)
            ->where('status', MembershipStatus::Active)
            ->whereHas('roles', fn ($query) => $query->where('roles.slug', Role::OWNER))
            ->exists();

        if (! $otherOwners) {
            throw ValidationException::withMessages([
                'member' => 'Tenant harus memiliki minimal satu Owner aktif.',
            ]);
        }
    }
}
