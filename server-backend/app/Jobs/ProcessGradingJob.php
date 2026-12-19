<?php

namespace App\Jobs;

use App\Events\GradingStatusUpdated;
use App\Models\AuditLog;
use App\Models\Submission;
use App\Services\EvaluationOrchestratorService;
use App\Support\AssessmentState;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class ProcessGradingJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 300;

    public function __construct(public readonly int $submissionId) {}

    public function handle(EvaluationOrchestratorService $orchestrator): void
    {
        // Concurrency lock: prevent multiple workers from grading the same submission concurrently
        // Lock TTL (310s) strictly exceeds job $timeout (300s) and is less than queue retry_after (330s)
        $lock = \Illuminate\Support\Facades\Cache::lock("grading_lock_submission_{$this->submissionId}", 310);
        if (!$lock->get()) {
            Log::warning("ProcessGradingJob: Submission {$this->submissionId} is currently being processed by another worker. Skipping duplicate run.");
            return;
        }

        try {
            DB::transaction(function () use ($orchestrator) {
                $submission = Submission::with(['files', 'exam', 'finalScore'])
                    ->whereKey($this->submissionId)->lockForUpdate()->first();
                if (!$submission || $submission->status !== 'queued' || !AssessmentState::mayReprocess($submission)) {
                    return;
                }
                $result = $orchestrator->evaluateSubmission($submission, $submission->student_id, 'job');
                $this->logCompletion($submission, $result, $orchestrator);
            });
        } finally {
            $lock->release();
        }

    }

    private function logCompletion(Submission $submission, array $result, EvaluationOrchestratorService $orchestrator): void
    {
        AuditLog::create([
            'user_id'       => $submission->student_id,
            'action'        => 'grading_completed',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
            'new_values'    => [
                'status'            => $result['submission']->status,
                'awarded_points'    => $result['final_score']?->awarded_points,
                'max_points'        => $result['final_score']?->max_points,
                'unresolved_points' => $result['final_score']?->unresolved_points,
                'ai_status'         => $result['ai']->status,
                'telemetry'         => $result['telemetry'] ?? $orchestrator->getLastTelemetry(),
                'attempts'          => $this->attempts(),
            ],
        ]);
    }

    public function failed(\Throwable $exception): void
    {
        Log::error("ProcessGradingJob failed for submission {$this->submissionId}: " . $exception->getMessage());
        $failed = DB::transaction(function () {
            $submission = Submission::with('finalScore')->whereKey($this->submissionId)->lockForUpdate()->first();
            if (!$submission || $submission->status !== 'queued' || !AssessmentState::mayReprocess($submission)) {
                return null;
            }
            $submission->update(['status' => 'grading_failed']);
            AuditLog::create([
                'user_id' => $submission->student_id,
                'action' => 'grading_failed',
                'resource_type' => 'Submission',
                'resource_id' => $submission->id,
                'new_values' => ['status' => 'grading_failed'],
            ]);
            return $submission;
        });
        if ($failed) {
            try {
                event(new GradingStatusUpdated($failed));
            } catch (\Throwable $e) {
                Log::debug('ProcessGradingJob: Broadcast skipped: ' . $e->getMessage());
            }
        }
    }
}
