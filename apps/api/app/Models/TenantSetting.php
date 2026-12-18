<?php

namespace App\Models;

use App\Core\Tenancy\BelongsToTenant;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['setting_key', 'setting_value'])]
class TenantSetting extends Model
{
    use BelongsToTenant;

    protected function casts(): array
    {
        return [
            'setting_value' => 'json',
        ];
    }
}
