<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\DatabaseBackup;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class BackupController extends Controller
{
    public function index(DatabaseBackup $backup): Response
    {
        return Inertia::render('settings/backups', [
            'backups' => $backup->all(),
            'offsite_configured' => $backup->offsiteConfigured(),
            'keep' => (int) config('magnova.backup.keep'),
        ]);
    }

    public function store(DatabaseBackup $backup): RedirectResponse
    {
        set_time_limit(300);

        try {
            $manifest = $backup->create();
        } catch (Throwable $e) {
            report($e);
            Inertia::flash('toast', ['type' => 'error', 'message' => 'The backup could not be made. Nothing was changed. Tell the developer.']);

            return to_route('backups.index');
        }

        $problem = ! $manifest['verified'] ? 'The backup was written but the check after writing FAILED. Do not rely on it.'
            : ($manifest['offsite_error'] !== null ? 'Backup made and checked, but the copy to R2 failed. Download it now.' : null);

        Inertia::flash('toast', $problem !== null
            ? ['type' => 'error', 'message' => $problem]
            : ['type' => 'success', 'message' => 'Backup made and checked.'.($manifest['offsite'] ? ' A copy is also in R2.' : '')]);

        return to_route('backups.index');
    }

    public function download(string $file): StreamedResponse
    {
        abort_unless(preg_match('/^magnova-\d{8}-\d{6}\.sql\.gz$/', $file) === 1, 404);
        $path = DatabaseBackup::DIRECTORY.'/'.$file;
        abort_unless(Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->download($path, $file, ['Content-Type' => 'application/gzip']);
    }
}
