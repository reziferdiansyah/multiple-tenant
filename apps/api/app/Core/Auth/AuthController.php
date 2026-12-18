<?php

namespace App\Core\Auth;

use App\Enums\MembershipStatus;
use App\Enums\TenantStatus;
use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantUser;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::guard('web')->attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages(['email' => 'Email atau password salah.']);
        }

        /** @var User $user */
        $user = Auth::guard('web')->user();

        if (! $user->isActive()) {
            Auth::guard('web')->logout();

            throw ValidationException::withMessages(['email' => 'Akun Anda dinonaktifkan.']);
        }

        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->saveQuietly();

        return $this->me($request);
    }

    public function logout(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    /**
     * User yang login dan daftar tenant yang dapat diakses (untuk pemilih tenant).
     */
    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $tenants = $user->is_super_admin
            ? Tenant::query()->orderBy('name')->get()->map(fn (Tenant $tenant) => $this->tenantSummary($tenant, []))
            : $user->memberships()
                ->where('status', MembershipStatus::Active)
                ->whereHas('tenant', fn ($query) => $query->where('status', TenantStatus::Active))
                ->with(['tenant', 'roles:roles.id,roles.name,roles.slug'])
                ->get()
                ->sortBy('tenant.name')
                ->values()
                ->map(fn (TenantUser $membership) => $this->tenantSummary(
                    $membership->tenant,
                    $membership->roles->pluck('name')->all(),
                ));

        return response()->json([
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'is_super_admin' => $user->is_super_admin,
                ],
                'tenants' => $tenants->values(),
            ],
        ]);
    }

    /**
     * @param  list<string>  $roles
     * @return array<string, mixed>
     */
    private function tenantSummary(Tenant $tenant, array $roles): array
    {
        return [
            'id' => $tenant->id,
            'name' => $tenant->name,
            'slug' => $tenant->slug,
            'status' => $tenant->status->value,
            'roles' => $roles,
        ];
    }
}
