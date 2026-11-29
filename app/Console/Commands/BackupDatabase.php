<?php

namespace App\Console\Commands;

use App\Services\DatabaseBackup;
use Illuminate\Console\Command;

class BackupDatabase extends Command
{
    protected $signature = 'magnova:backup';

    protected $description = 'Back up the whole database to a checked, gzipped SQL file (and to R2 when it is set up)';

    public function handle(DatabaseBackup $backup): int
    {
        $manifest = $backup->create();

        $this->info("Backup {$manifest['file']}: ".number_format($manifest['size'] / 1024, 1).' KB, '.array_sum($manifest['tables']).' rows in '.count($manifest['tables']).' tables.');
        $this->line('Checked after writing: '.($manifest['verified'] ? 'yes' : 'NO'));
        $this->line('Off-site copy: '.($manifest['offsite'] ? 'uploaded' : ($manifest['offsite_error'] ? 'FAILED: '.$manifest['offsite_error'] : 'not set up')));

        return $manifest['verified'] && $manifest['offsite_error'] === null ? self::SUCCESS : self::FAILURE;
    }
}
