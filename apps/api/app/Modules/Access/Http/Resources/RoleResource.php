<?php

namespace App\Modules\Access\Http\Resources;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Role
 */
class RoleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'is_system' => $this->is_system,
            'is_owner' => $this->isOwner(),
            'members_count' => $this->whenCounted('memberships'),
            'permissions' => $this->whenLoaded('permissions', fn () => $this->permissions
                ->map(fn (Permission $permission) => $permission->slug)
                ->sort()
                ->values()),
        ];
    }
}
