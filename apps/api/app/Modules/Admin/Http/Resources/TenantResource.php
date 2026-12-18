<?php

namespace App\Modules\Admin\Http\Resources;

use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Tenant
 */
class TenantResource extends JsonResource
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
            'business_type' => $this->business_type,
            'status' => $this->status->value,
            'timezone' => $this->timezone,
            'currency' => $this->currency,
            'members_count' => $this->whenCounted('memberships'),
            'domains' => TenantDomainResource::collection($this->whenLoaded('domains')),
            'created_at' => $this->created_at,
        ];
    }
}
