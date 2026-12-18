<?php

namespace App\Modules\Access\Http\Controllers;

use App\Core\Audit\AuditLogger;
use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use App\Modules\Access\Http\Requests\RoleRequest;
use App\Modules\Access\Http\Resources\RoleResource;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Role tenant aktif ({role} di-scope oleh BelongsToTenant).
 * - Owner tidak dapat diubah atau dihapus.
 * - Role sistem lain: nama tetap, permission dapat diubah.
 * - Role yang masih dipakai anggota tidak dapat dihapus.
 */
class RoleController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(): AnonymousResourceCollection
    {
        $roles = Role::query()
            ->withCount('memberships')
            ->with('permissions:id,slug')
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->get();

        return RoleResource::collection($roles);
    }

    public function show(Role $role): RoleResource
    {
        return new RoleResource($role->load('permissions:id,slug')->loadCount('memberships'));
    }

    public function store(RoleRequest $request): RoleResource
    {
        $data = $request->validated();

        $role = DB::transaction(function () use ($data): Role {
            $role = Role::create([
                'name' => $data['name'],
                'slug' => $this->uniqueSlug($data['name']),
                'is_system' => false,
            ]);
            $this->syncPermissions($role, $data['permissions']);

            return $role;
        });

        return $this->show($role);
    }

    public function update(RoleRequest $request, Role $role): RoleResource
    {
        if ($role->isOwner()) {
            throw ValidationException::withMessages(['role' => 'Role Owner tidak dapat diubah.']);
        }

        $data = $request->validated();

        if ($role->is_system && isset($data['name']) && $data['name'] !== $role->name) {
            throw ValidationException::withMessages(['name' => 'Nama role sistem tidak dapat diubah.']);
        }

        DB::transaction(function () use ($role, $data): void {
            if (isset($data['name'])) {
                $role->update(['name' => $data['name']]);
            }

            if (isset($data['permissions'])) {
                $this->syncPermissions($role, $data['permissions']);
            }
        });

        return $this->show($role);
    }

    public function destroy(Role $role): Response
    {
        if ($role->is_system) {
            throw ValidationException::withMessages(['role' => 'Role sistem tidak dapat dihapus.']);
        }

        if ($role->memberships()->exists()) {
            throw ValidationException::withMessages(['role' => 'Role masih dipakai anggota. Pindahkan anggota ke role lain terlebih dahulu.']);
        }

        $role->delete();

        return response()->noContent();
    }

    /**
     * @param  list<string>  $slugs
     */
    private function syncPermissions(Role $role, array $slugs): void
    {
        $before = $role->permissions()->pluck('slug')->sort()->values()->all();
        $role->permissions()->sync(Permission::query()->whereIn('slug', $slugs)->pluck('id'));
        $after = $role->permissions()->pluck('slug')->sort()->values()->all();

        if ($before !== $after) {
            $this->audit->log('permissions.synced', $role, ['permissions' => $before], ['permissions' => $after]);
        }
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'role';
        $slug = $base;
        $i = 2;

        while (Role::query()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
