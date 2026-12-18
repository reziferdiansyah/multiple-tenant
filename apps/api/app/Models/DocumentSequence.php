<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Dipakai hanya oleh DocumentNumberService (tenant_id selalu eksplisit).
 */
#[Fillable(['tenant_id', 'document_type', 'document_year', 'sequence_number'])]
class DocumentSequence extends Model {}
