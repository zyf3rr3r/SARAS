<?php

namespace App\Providers;

use Illuminate\Console\Events\CommandStarting;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;
use PDOException;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Event::listen(\Illuminate\Queue\Events\Looping::class, [\App\Services\EngineHealthService::class, 'heartbeat']);
        Event::listen(CommandStarting::class, function (CommandStarting $event): void {
            if ($event->command !== 'serve') {
                return;
            }

            try {
                $hasSessionColumn = Schema::hasColumn('users', 'active_session_id');
            } catch (QueryException|PDOException) {
                throw new RuntimeException(
                    'SARAS cannot start because the configured database is unavailable. Start MySQL, then run php artisan migrate --force from server-backend.',
                );
            }

            if (! $hasSessionColumn) {
                throw new RuntimeException(
                    'SARAS cannot start because users.active_session_id is missing. Run php artisan migrate --force from server-backend.',
                );
            }
        });
    }
}
