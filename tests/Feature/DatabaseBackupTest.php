<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\User;
use App\Services\DatabaseBackup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PDO;
use Tests\TestCase;

class DatabaseBackupTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->user = User::factory()->create();
        Client::create(['tenant_id' => $this->user->tenant_id, 'name' => "O'Neil Unit", 'address' => "Plot 5,\nBhubaneswar \"Odisha\"", 'active' => true, 'gstin' => null]);
        Client::create(['tenant_id' => $this->user->tenant_id, 'name' => 'Second Unit', 'active' => true]);
    }

    public function test_a_backup_is_written_checked_and_described_in_a_manifest(): void
    {
        $manifest = app(DatabaseBackup::class)->create();

        $this->assertTrue($manifest['verified']);
        $this->assertSame(2, $manifest['tables']['clients']);
        $this->assertSame(1, $manifest['tables']['users']);
        $this->assertArrayNotHasKey('sessions', $manifest['tables']);
        $this->assertArrayNotHasKey('login_otps', $manifest['tables']);
        $this->assertMatchesRegularExpression('/^magnova-\d{8}-\d{6}\.sql\.gz$/', $manifest['file']);

        $path = Storage::disk('local')->path('backups/'.$manifest['file']);
        $this->assertSame(hash_file('sha256', $path), $manifest['sha256']);
        $this->assertSame($manifest['size'], filesize($path));
        $this->assertStringContainsString('-- END OF BACKUP', (string) gzdecode((string) file_get_contents($path)));
        Storage::disk('local')->assertExists('backups/'.$manifest['file'].'.json');
    }

    public function test_the_file_restores_into_an_empty_database_with_every_value_intact(): void
    {
        $manifest = app(DatabaseBackup::class)->create();
        $sql = (string) gzdecode((string) file_get_contents(Storage::disk('local')->path('backups/'.$manifest['file'])));

        $fresh = new PDO('sqlite::memory:');
        $fresh->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $fresh->exec($sql);

        $this->assertSame((int) DB::table('clients')->count(), (int) $fresh->query('select count(*) from clients')->fetchColumn());
        $this->assertSame((int) DB::table('users')->count(), (int) $fresh->query('select count(*) from users')->fetchColumn());
        $this->assertSame("Plot 5,\nBhubaneswar \"Odisha\"", $fresh->query("select address from clients where name = 'O''Neil Unit'")->fetchColumn());
        $this->assertNull($fresh->query("select gstin from clients where name = 'O''Neil Unit'")->fetchColumn() ?: null);
    }

    public function test_only_the_newest_copies_are_kept(): void
    {
        config(['magnova.backup.keep' => 2]);
        $backup = app(DatabaseBackup::class);

        foreach ([0, 1, 2] as $second) {
            Carbon::setTestNow(Carbon::parse('2026-11-04 02:30:00', 'Asia/Kolkata')->addSeconds($second));
            $backup->create();
        }
        Carbon::setTestNow();

        $this->assertCount(2, $backup->all());
        $this->assertCount(2, array_filter(Storage::disk('local')->files('backups'), fn ($f) => str_ends_with($f, '.sql.gz')));
        $this->assertStringContainsString('02:30:02', $backup->all()[0]['created_at']);
    }

    public function test_a_copy_goes_to_r2_when_it_is_set_up_and_not_otherwise(): void
    {
        $manifest = app(DatabaseBackup::class)->create();
        $this->assertFalse($manifest['offsite']);
        $this->assertNull($manifest['offsite_error']);

        Storage::fake('backup_r2');
        config(['filesystems.disks.backup_r2.bucket' => 'magnova-backups']);
        Carbon::setTestNow(now()->addMinute());
        $manifest = app(DatabaseBackup::class)->create();
        Carbon::setTestNow();

        $this->assertTrue($manifest['offsite']);
        Storage::disk('backup_r2')->assertExists('backups/'.$manifest['file']);
        Storage::disk('backup_r2')->assertExists('backups/'.$manifest['file'].'.json');
    }

    public function test_the_command_backs_up_and_the_schedule_runs_it_at_2_30_am_india_time(): void
    {
        $this->artisan('magnova:backup')->assertSuccessful();
        $this->assertCount(1, app(DatabaseBackup::class)->all());

        // 2:30 AM India time is 21:00 UTC (the app clock), which is how the schedule lists it.
        Artisan::call('schedule:list');
        $this->assertMatchesRegularExpression('/0\s+21\s+\*\s+\*\s+\*\s+php artisan magnova:backup/', Artisan::output());
    }

    public function test_the_backups_page_makes_lists_and_downloads_a_backup(): void
    {
        $this->get(route('backups.index'))->assertRedirect(route('login'));

        $this->actingAs($this->user)->post(route('backups.store'))->assertRedirect(route('backups.index'));

        $page = $this->actingAs($this->user)->get(route('backups.index'));
        $page->assertInertia(fn ($p) => $p->component('settings/backups')->has('backups', 1)->where('backups.0.verified', true)->where('offsite_configured', false));

        $file = app(DatabaseBackup::class)->all()[0]['file'];
        $this->actingAs($this->user)->get(route('backups.download', $file))->assertOk()->assertDownload($file);
    }

    public function test_only_real_backup_file_names_can_be_downloaded(): void
    {
        Storage::disk('local')->put('secret.txt', 'x');

        foreach (['secret.txt', '..%2Fsecret.txt', 'magnova-20260101-000000.sql.gz'] as $name) {
            $this->actingAs($this->user)->get('/settings/backups/'.$name)->assertNotFound();
        }
    }
}
