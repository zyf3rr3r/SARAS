<?php

namespace App\Services;

use Illuminate\Queue\Events\Looping;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Throwable;

class EngineHealthService
{
    private static function pulseKey(string $connection, string $queue): string
    {
        return "saras:grading:worker:$connection:$queue";
    }

    public static function heartbeat(Looping $event): void
    {
        $connection = config('queue.default');
        $queue = config("queue.connections.$connection.queue", 'default');
        if ($event->connectionName !== $connection || !in_array($queue, explode(',', $event->queue), true)) {
            return;
        }
        try {
            // A busy ProcessGradingJob can legitimately run for 300 seconds.
            Cache::put(self::pulseKey($connection, $queue), now()->timestamp, 330);
        } catch (Throwable) {
            // A monitoring failure must not stop consumption of the queue.
        }
    }

    private function probe(callable $test): string
    {
        try {
            return $test() ? 'online' : 'offline';
        } catch (Throwable) {
            return 'offline';
        }
    }

    public function snapshot(): array
    {
        $connection = (string) config('queue.default');
        $queue = config("queue.connections.$connection.queue", 'default');
        $sync = $connection === 'sync';
        $testing = app()->environment('testing');
        $ai = $testing && config('saras.allow_synthetic_ai_inference') === true;
        $sandbox = $testing && config('saras.allow_synthetic_sandbox_execution') === true;

        $db = $this->probe(fn () => DB::selectOne('SELECT 1 AS ok')->ok);
        $counts = null;
        $age = null;
        try {
            $counts = DB::table('submissions')->whereIn('status', ['queued', 'grading_failed'])
                ->groupBy('status')->selectRaw('status, count(*) as total')->pluck('total', 'status');
            if (!$sync) {
                $last = Cache::get(self::pulseKey($connection, $queue));
                $age = is_int($last) ? max(0, now()->timestamp - $last) : null;
            }
        } catch (Throwable) {
            // Keep missing measurements distinct from zero outstanding jobs.
        }
        $pending = $counts === null ? null : (int) $counts->get('queued', 0);
        $failed = $counts === null ? null : (int) $counts->get('grading_failed', 0);
        $engines = [
            'database' => $db,
            'queue' => $sync ? 'inline' : $this->probe(fn () => $connection !== 'null'
                && is_numeric(Queue::connection($connection)->size($queue))),
            'worker' => $sync ? 'inline' : ($age === null || $age >= 330 ? 'offline' : ($age > 45 ? 'delayed' : 'online')),
            'docx_parser' => $this->probe(fn () => app(FileParserService::class)->parserAvailable('docx')),
            'xlsx_parser' => $this->probe(fn () => app(FileParserService::class)->parserAvailable('xlsx')),
            'ollama_ai' => !$ai ? 'disabled' : $this->probe(fn () => app(OllamaService::class)->verifyModelIdentity()['verified']),
            'programming_sandbox' => !$sandbox ? 'disabled' : $this->probe(fn () => app(ProgrammingSandboxService::class)->isAvailable()),
            'database_sandbox' => !$sandbox ? 'disabled' : $this->probe(fn () => app(DatabaseSandboxService::class)->isAvailable()),
        ];
        $engines['docx_xlsx_parser'] = $engines['docx_parser'] === 'online' && $engines['xlsx_parser'] === 'online'
            ? 'online' : 'offline';
        $webConfigured = $sandbox && trim((string) config('services.web_runner.url')) !== ''
            && trim((string) config('services.web_runner.token')) !== '';

        return [
            'status' => $failed === 0 && !array_intersect(['offline', 'delayed'], $engines) ? 'ready' : 'degraded',
            'timestamp' => now()->toIso8601String(),
            'engines' => $engines + [
                'queue_connection' => $connection,
                'web_runner' => $webConfigured ? 'configured' : 'proctor_review',
            ],
            'grading' => ['pending' => $pending, 'failed' => $failed, 'heartbeat_age_seconds' => $age],
            'features' => [
                'web_development' => (bool) config('saras.enable_web_dev', false),
                'attendance' => (bool) config('saras.enable_attendance', false),
                'expanded_oversight_authority' => (bool) config('saras.enable_expanded_oversight_authority', false),
            ],
        ];
    }
}
