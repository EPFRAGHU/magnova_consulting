<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Every night at 2:30 AM India time. Needs the server to run `php artisan schedule:run` every minute (Coolify Scheduled Task).
Schedule::command('magnova:backup')->dailyAt('02:30')->timezone('Asia/Kolkata')->withoutOverlapping();
