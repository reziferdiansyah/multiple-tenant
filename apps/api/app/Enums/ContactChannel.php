<?php

namespace App\Enums;

/**
 * Media komunikasi dengan customer (berbeda dengan lead source = sumber pertama mengenal usaha).
 */
enum ContactChannel: string
{
    case Whatsapp = 'whatsapp';
    case Phone = 'phone';
    case Email = 'email';
    case WalkIn = 'walk_in';
    case Other = 'other';
}
