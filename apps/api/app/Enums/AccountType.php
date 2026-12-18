<?php

namespace App\Enums;

/**
 * Jenis akun pada daftar akun sederhana (bukan pembukuan berpasangan).
 */
enum AccountType: string
{
    /** Tempat uang disimpan: kas tunai, rekening bank. */
    case Cash = 'cash';

    /** Sumber uang masuk dari pembayaran invoice. */
    case Income = 'income';

    /** Pos biaya untuk pengeluaran, contoh: Bensin & Solar. */
    case Expense = 'expense';
}
