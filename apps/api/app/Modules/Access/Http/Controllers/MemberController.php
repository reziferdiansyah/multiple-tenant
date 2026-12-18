<?php

namespace App\Modules\Access\Http\Controllers;

use App\Core\Tenancy\TenantContext;
use App\Http\Controllers\Controller;
use App\Models\TenantUser;
use App\Models\User;
use App\Modules\Access\Actions\AddMember;
use App\Modules\Access\Actions\OwnerGuard;
use App\Modules\Access\Actions\UpdateMember;
use App\Modules\Access\Http\Requests\StoreMemberRequest;
use App\Modules\Access\Http\Requests\UpdateMemberRequest;
use App\Modules\Access\Http\Resources\MemberResource;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * Anggota tenant aktif. {member} adalah id tenant_users, selalu dicari
 * di dalam tenant aktif (data tenant lain menghasilkan 404).
 */
class MemberController extends Controller
{
    public function __construct(private readonly TenantContext $context) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));

        $members = $this->query()
            ->when($search !== '', fn ($query) => $query->whereHas('user', fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->orderBy('id')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return MemberResource::collection($members);
    }

    public function store(StoreMemberRequest $request, AddMember $addMember): MemberResource
    {
        /** @var User $actor */
        $actor = $request->user();
        $membership = $addMember->handle($request->validated(), $actor);

        return new MemberResource($membership->load(['user', 'roles']));
    }

    public function show(int $member): MemberResource
    {
        return new MemberResource($this->query()->findOrFail($member));
    }

    public function update(UpdateMemberRequest $request, int $member, UpdateMember $updateMember): MemberResource
    {
        /** @var User $actor */
        $actor = $request->user();
        $membership = $updateMember->handle($this->query()->findOrFail($member), $request->validated(), $actor);

        return new MemberResource($membership->load(['user', 'roles']));
    }

    public function destroy(Request $request, int $member, OwnerGuard $ownerGuard): Response
    {
        $membership = $this->query()->findOrFail($member);

        if ($membership->user_id === $request->user()?->id) {
            throw ValidationException::withMessages(['member' => 'Anda tidak dapat menghapus keanggotaan sendiri.']);
        }

        if ($ownerGuard->isActiveOwner($membership)) {
            /** @var User $actor */
            $actor = $request->user();
            $ownerGuard->ensureActorIsOwner($actor, $membership->tenant_id);
            $ownerGuard->ensureNotLastOwner($membership);
        }

        $membership->delete();

        return response()->noContent();
    }

    /**
     * @return Builder<TenantUser>
     */
    private function query(): Builder
    {
        return TenantUser::query()
            ->where('tenant_id', $this->context->id())
            ->with(['user', 'roles']);
    }
}
