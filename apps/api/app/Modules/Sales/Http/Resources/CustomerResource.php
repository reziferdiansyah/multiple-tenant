<?php

namespace App\Modules\Sales\Http\Resources;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Customer
 */
class CustomerResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'customer_number' => $this->customer_number,
            'name' => $this->name,
            'company_name' => $this->company_name,
            'phone' => $this->phone,
            'whatsapp' => $this->whatsapp,
            'email' => $this->email,
            'address' => $this->address,
            'status' => $this->status->value,
            'lead_source' => $this->whenLoaded('leadSource', fn () => $this->leadSource ? ['id' => $this->leadSource->id, 'name' => $this->leadSource->name] : null),
            'lead_source_id' => $this->lead_source_id,
            'lead_source_detail' => $this->lead_source_detail,
            'contact_channel' => $this->contact_channel?->value,
            'notes' => $this->notes,
            'converted_at' => $this->converted_at?->toIso8601String(),
            'created_at' => $this->created_at->toIso8601String(),
            'deleted' => $this->trashed(),
            'quotations_count' => $this->whenCounted('quotations'),
            'projects_count' => $this->whenCounted('projects'),
            'quotations' => QuotationResource::collection($this->whenLoaded('quotations')),
            'projects' => ProjectResource::collection($this->whenLoaded('projects')),
        ];
    }
}
