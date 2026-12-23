<?php

use App\Jobs\ProcessGradingJob;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Queue\Events\JobProcessed;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;

// Loaded only after entry.php has verified both disposable databases.
if (!isset($loadSize, $app, $host, $id) || !$app->environment('testing') || $host !== "saras-demo-$id-sql") {
    throw new RuntimeException('Use the isolated classroom runner.');
}

// Measure actual deterministic work, including both sandboxes, separately from model latency.
config(['saras.allow_synthetic_ai_inference' => false, 'saras.allow_live_synthetic_ai_http' => false]);
Queue::createPayloadUsing(static fn () => ['classroom_enqueued' => microtime(true)]);
Event::listen(JobFailed::class, static function () use ($storage) {
    touch($storage . '/classroom.failed');
});
Event::listen(JobProcessing::class, static function (JobProcessing $event) use (&$jobStart) {
    $jobStart = microtime(true);
});
Event::listen(JobProcessed::class, static function (JobProcessed $event) use (&$jobStart, $storage) {
    $payload = $event->job->payload();
    if (($payload['displayName'] ?? null) !== ProcessGradingJob::class) {
        return;
    }
    $end = microtime(true);
    $metrics = [
        'wait' => max(0, ($jobStart - $payload['classroom_enqueued']) * 1000),
        'grade' => ($end - $jobStart) * 1000,
        'end' => $end * 1000,
        'peak' => memory_get_peak_usage(true),
        'attempt' => $event->job->attempts(),
    ];
    file_put_contents($storage . '/classroom.ndjson', json_encode($metrics, JSON_THROW_ON_ERROR) . "\n", FILE_APPEND | LOCK_EX);
});

if (!$http && ($argv[1] ?? '') === 'classroom-verify') {
    $checks = [
        'submissions' => DB::table('submissions')->count(),
        'provisional' => DB::table('submissions')->where('status', 'provisional')->count(),
        'files' => DB::table('submission_files')->distinct()->count('submission_id'),
        'scores' => DB::table('final_scores')->where('awarded_points', 20)->where('max_points', 20)
            ->where('unresolved_points', 0)->whereNull('confirmed_at')->where('is_released', false)
            ->distinct()->count('submission_id'),
        'completions' => DB::table('audit_logs')->where('action', 'grading_completed')->count(),
        'failed' => DB::table('failed_jobs')->count(),
        'jobs' => DB::table('jobs')->count(),
    ];
    echo json_encode($checks, JSON_THROW_ON_ERROR);
    exit(0);
}
