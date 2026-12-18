<?php

namespace App\Enums;

/**
 * Status tersimpan. "Kedaluwarsa" dihitung dari valid_until (lihat Quotation::displayStatus()).
 */
enum QuotationStatus: string
{
    case Draft = 'draft';
    case Sent = 'sent';
    case Approved = 'approved';
    case Rejected = 'rejected';
}
