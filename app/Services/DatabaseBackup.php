<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

/**
 * A full copy of the application database as a gzipped SQL file, made in pure PHP so it needs no mysqldump on the
 * server. Each file has a small JSON manifest beside it: the row count of every table, the SHA-256 of the file, and
 * whether the copy was checked after writing. It is a safety copy; restoring is a deliberate step done by hand
 * into an EMPTY database (gunzip -c file | mysql ...), never onto the live one.
 */
class DatabaseBackup
{
    public const DIRECTORY = 'backups';

    private const CHUNK = 500;

    /**
     * Make a backup now, check it, copy it off the server when an off-site disk is configured, and trim old copies.
     *
     * @return array<string, mixed> the manifest
     */
    public function create(): array
    {
        $disk = Storage::disk('local');
        $disk->makeDirectory(self::DIRECTORY);

        $name = 'magnova-'.now('Asia/Kolkata')->format('Ymd-His').'.sql.gz';
        $relative = self::DIRECTORY.'/'.$name;
        $path = $disk->path($relative);

        $counts = $this->dump($path);
        $verified = $this->verify($path, $counts);

        $manifest = [
            'file' => $name,
            'created_at' => now('Asia/Kolkata')->format('Y-m-d H:i:s'),
            'size' => filesize($path) ?: 0,
            'sha256' => hash_file('sha256', $path),
            'tables' => $counts,
            'verified' => $verified,
            'offsite' => null,
            'offsite_error' => null,
        ];

        if ($verified) {
            [$manifest['offsite'], $manifest['offsite_error']] = $this->copyOffsite($relative);
        }

        $json = json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $disk->put($relative.'.json', $json);
        if ($manifest['offsite']) {
            try {
                Storage::disk(config('magnova.backup.offsite_disk'))->put(self::DIRECTORY.'/'.$name.'.json', $json);
            } catch (Throwable $e) {
                report($e);
            }
        }
        $this->trim();

        return $manifest;
    }

    /**
     * Backups on this server, newest first.
     *
     * @return array<int, array<mixed, mixed>>
     */
    public function all(): array
    {
        $disk = Storage::disk('local');

        return collect($disk->files(self::DIRECTORY))
            ->filter(fn (string $file) => str_ends_with($file, '.sql.gz.json'))
            ->map(fn (string $file) => (array) json_decode((string) $disk->get($file), true))
            ->filter(fn (array $manifest) => isset($manifest['file']) && $disk->exists(self::DIRECTORY.'/'.$manifest['file']))
            ->sortByDesc('file')
            ->values()
            ->all();
    }

    /** Is the off-site copy switched on (an R2 / S3 bucket is configured)? */
    public function offsiteConfigured(): bool
    {
        return (bool) config('filesystems.disks.'.config('magnova.backup.offsite_disk').'.bucket');
    }

    /**
     * Write the gzipped SQL file and return the rows written for each table.
     *
     * @return array<string, int>
     */
    private function dump(string $path): array
    {
        $connection = DB::connection();
        $driver = $connection->getDriverName();
        $quote = fn (string $identifier) => $driver === 'mysql' || $driver === 'mariadb' ? '`'.str_replace('`', '``', $identifier).'`' : '"'.str_replace('"', '""', $identifier).'"';

        $handle = gzopen($path, 'wb9');
        if ($handle === false) {
            throw new RuntimeException('Could not write the backup file.');
        }

        $counts = [];

        try {
            // One consistent snapshot of every table, so counts and rows agree even while people are working.
            $connection->beginTransaction();

            gzwrite($handle, '-- Magnova database backup, '.now('Asia/Kolkata')->format('Y-m-d H:i:s')." India time\n");
            gzwrite($handle, "-- Restore into an EMPTY database only.\n");
            if ($driver === 'mysql' || $driver === 'mariadb') {
                gzwrite($handle, "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n");
            }

            foreach ($this->tables() as $table) {
                $gzCreate = $this->createStatement($driver, $table);
                gzwrite($handle, "\n-- Table {$table}\n{$gzCreate};\n");

                $total = (int) $connection->table($table)->count();
                $written = 0;
                $columns = null;
                $tuples = [];

                foreach ($connection->table($table)->cursor() as $row) {
                    $row = (array) $row;
                    $columns ??= implode(', ', array_map($quote, array_keys($row)));
                    $tuples[] = '('.implode(', ', array_map(fn ($v) => $this->literal($connection->getPdo(), $v), array_values($row))).')';
                    $written++;
                    if (count($tuples) >= self::CHUNK) {
                        $this->writeRows($handle, $quote($table), $table, (string) $columns, $tuples);
                        $tuples = [];
                    }
                }
                if ($tuples !== []) {
                    $this->writeRows($handle, $quote($table), $table, (string) $columns, $tuples);
                }
                if ($written !== $total) {
                    throw new RuntimeException("Table {$table}: {$written} rows written, {$total} expected.");
                }

                $counts[$table] = $written;
            }

            if ($driver === 'mysql' || $driver === 'mariadb') {
                gzwrite($handle, "\nSET FOREIGN_KEY_CHECKS=1;\n");
            }
            gzwrite($handle, "-- END OF BACKUP\n");
        } catch (Throwable $e) {
            gzclose($handle);
            @unlink($path);
            $connection->rollBack();

            throw $e;
        }

        $connection->rollBack();
        gzclose($handle);

        return $counts;
    }

    /**
     * One INSERT for a batch of rows, followed by a marker line the check below adds up (a value can span lines, so rows
     * are not counted by line).
     *
     * @param  resource  $handle
     * @param  list<string>  $tuples
     */
    private function writeRows($handle, string $quotedTable, string $table, string $columns, array $tuples): void
    {
        gzwrite($handle, 'INSERT INTO '.$quotedTable." ({$columns}) VALUES\n".implode(",\n", $tuples).";\n");
        gzwrite($handle, "-- ROWS {$table} ".count($tuples)."\n");
    }

    /**
     * Read the file back: it must decompress completely, end with the closing line, and hold one INSERT row for
     * every counted row.
     *
     * @param  array<string, int>  $counts
     */
    private function verify(string $path, array $counts): bool
    {
        $handle = gzopen($path, 'rb');
        if ($handle === false) {
            return false;
        }

        $last = '';
        $rows = [];
        while (! gzeof($handle)) {
            $line = gzgets($handle);
            if ($line === false) {
                break;
            }
            $line = rtrim($line, "\r\n");
            if (preg_match('/^-- ROWS (\S+) (\d+)$/', $line, $m)) {
                $rows[$m[1]] = ($rows[$m[1]] ?? 0) + (int) $m[2];
            }
            if ($line !== '') {
                $last = $line;
            }
        }
        gzclose($handle);
        if ($last !== '-- END OF BACKUP') {
            return false;
        }

        foreach ($counts as $name => $count) {
            if ($count > 0 && ($rows[$name] ?? 0) !== $count) {
                return false;
            }
        }

        return true;
    }

    /** @return array{0: bool, 1: string|null} copied?, error text */
    private function copyOffsite(string $relative): array
    {
        if (! $this->offsiteConfigured()) {
            return [false, null];
        }

        try {
            $stream = Storage::disk('local')->readStream($relative);
            Storage::disk(config('magnova.backup.offsite_disk'))->put(self::DIRECTORY.'/'.basename($relative), $stream);
            if (is_resource($stream)) {
                fclose($stream);
            }

            return [true, null];
        } catch (Throwable $e) {
            report($e);

            return [false, substr($e->getMessage(), 0, 300)];
        }
    }

    /** Keep the newest copies on this server and delete the rest. */
    private function trim(): void
    {
        $disk = Storage::disk('local');
        $keep = max(1, (int) config('magnova.backup.keep'));

        collect($disk->files(self::DIRECTORY))
            ->filter(fn (string $file) => str_ends_with($file, '.sql.gz'))
            ->sortDesc()
            ->slice($keep)
            ->each(function (string $file) use ($disk) {
                $disk->delete([$file, $file.'.json']);
            });
    }

    /** @return array<int, string> */
    private function tables(): array
    {
        $skip = (array) config('magnova.backup.skip_tables');

        // A MySQL server holds several databases (Coolify's also has one called "default"): only this connection's own tables.
        $schema = in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true) ? DB::connection()->getDatabaseName() : null;

        return collect(Schema::getTableListing($schema, schemaQualified: false))
            ->unique()
            ->reject(fn (string $table) => in_array($table, $skip, true) || str_starts_with($table, 'sqlite_'))
            ->sort()
            ->values()
            ->all();
    }

    private function createStatement(string $driver, string $table): string
    {
        if ($driver === 'mysql' || $driver === 'mariadb') {
            $row = (array) DB::selectOne('SHOW CREATE TABLE `'.str_replace('`', '``', $table).'`');

            return (string) ($row['Create Table'] ?? array_values($row)[1]);
        }

        // SQLite (used by the tests): the table definition only.
        return (string) DB::selectOne('select sql from sqlite_master where type = ? and name = ?', ['table', $table])->sql;
    }

    private function literal(\PDO $pdo, mixed $value): string
    {
        if ($value === null) {
            return 'NULL';
        }
        if (is_bool($value)) {
            return $value ? '1' : '0';
        }
        if (is_int($value)) {
            return (string) $value;
        }

        return $pdo->quote((string) $value);
    }
}
