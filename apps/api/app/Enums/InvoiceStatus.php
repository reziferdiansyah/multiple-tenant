<?php

namespace App\Enums;

/**
 * Partial dan paid tidak diatur manual: dihitung dari total pembayaran (Invoice::syncPayments()).
 * "Jatuh tempo" dihitung dari due_date (lihat Invoice::displayStatus()).
 */
enum InvoiceStatus: string
{
    case Draft = 'draft';
    case Issued = 'issued';
    case Partial = 'partial';
    case Paid = 'paid';
    case Cancelled = 'cancelled';

    /** Masih bisa menerima pembayaran. */
    public function isPayable(): bool
    {
        return $this === self::Issued || $this === self::Partial;
    }
}
