<?php

namespace App\Console\Commands;

use App\Core\Access\ModuleRegistry;
use Illuminate\Console\Command;

class SyncModules extends Command
{
    protected $signature = 'modules:sync';

    protected $description = 'Sinkronkan module registry (config/modules.php) ke database';

    public function handle(ModuleRegistry $registry): int
    {
        $registry->sync();
        $this->info('Module registry tersinkron: '.count($registry->definitions()).' modul.');

        return self::SUCCESS;
    }
}
