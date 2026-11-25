<?php

use App\Models\AppMapping;
use App\Services\AppUserSync;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Bring app users (Eluthukkal app, Alphabets app, ...) into their company's Users list.
Artisan::command('apps:sync-users {mapping? : App mapping id; all connected apps when left out}', function (AppUserSync $sync) {
    $apps = AppMapping::query()
        ->whereNotNull('api_url')->where('api_url', '!=', '')
        ->whereNotNull('api_key')
        ->when($this->argument('mapping'), fn ($q, $id) => $q->where('id', $id))
        ->get();

    if ($apps->isEmpty()) {
        $this->warn('No app has an API URL and integration key set.');
        return 0;
    }

    $failed = 0;
    foreach ($apps as $app) {
        try {
            $s = $sync->sync($app);
            $this->info("#{$app->id} {$app->name} ({$app->company_key}): {$s['total']} users, {$s['created']} new, {$s['linked']} matched, {$s['updated']} updated");
        } catch (\Throwable $e) {
            $failed++;
            $this->error("#{$app->id} {$app->name} ({$app->company_key}): {$e->getMessage()}");
        }
    }

    return $failed ? 1 : 0;
})->purpose('Import the users of each connected app into its company');

Schedule::command('apps:sync-users')->everyTenMinutes()->withoutOverlapping();
