<?php

namespace App\Modules\Access\Actions;

use App\Core\Tenancy\TenantContext;
use App\Enums\MembershipStatus;
use App\Models\TenantUser;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Menambahkan user ke tenant aktif. Bila email sudah terdaftar (misal anggota
 * tenant lain), akun yang sama dipakai; bila belum, akun baru dibuat.
 */
class AddMember
{
    public function __construct(
        private readonly TenantContext $context,
        private readonly OwnerGuard $ownerGuard,
    ) {}

    /**
     * @param  array{email: string, name?: string|null, password?: string|null, role_ids: list<int>}  $data
     */
    public function handle(array $data, User $actor): TenantUser
    {
        $tenantId = $this->context->id();

        if ($this->ownerGuard->includesOwnerRole($data['role_ids'])) {
            $this->ownerGuard->ensureActorIsOwner($actor, $tenantId);
        }

        return DB::transaction(function () use ($data, $tenantId): TenantUser {
            $user = User::firstOrCreate(['email' => $data['email']], [
                'name' => $data['name'] ?? $data['email'],
                'password' => $data['password'] ?? null,
            ]);

            $alreadyMember = TenantUser::query()
                ->where('tenant_id', $tenantId)
                ->where('user_id', $user->id)
                ->exists();

            if ($alreadyMember) {
                throw ValidationException::withMessages(['email' => 'User ini sudah menjadi anggota tenant.']);
            }

            $membership = TenantUser::create([
                'tenant_id' => $tenantId,
                'user_id' => $user->id,
                'status' => MembershipStatus::Active,
                'joined_at' => now(),
            ]);

            $membership->roles()->sync($data['role_ids']);

            return $membership;
        });
    }
}
