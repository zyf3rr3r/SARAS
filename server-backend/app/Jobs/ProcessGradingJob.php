<?php

namespace App\Jobs;

use App\Events\GradingStatusUpdated;
use App\Models\AuditLog;
use App\Models\Submission;
use App\Services\EvaluationOrchestratorService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ProcessGradingJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 300;

    public function __construct(public readonly int $submissionId) {}

    public function handle(EvaluationOrchestratorService $orchestrator): void
    {
        $submission = Submission::with(['files', 'exam', 'finalScore'])->findOrFail($this->submissionId);

        // Guard against corrupting already released or faculty-confirmed records
        if ($submission->status === 'official_released' || in_array($submission->finalScore?->status, ['confirmed', 'overridden'], true)) {
            Log::info("ProcessGradingJob: Submission {$this->submissionId} is already {$submission->status} (final_score status: {$submission->finalScore?->status}). Skipping evaluation.");
            return;
        }

        // Concurrency lock: prevent multiple workers from grading the same submission concurrently
        // Lock TTL (310s) strictly exceeds job $timeout (300s) and is less than queue retry_after (330s)
        $lock = \Illuminate\Support\Facades\Cache::lock("grading_lock_submission_{$this->submissionId}", 310);
        if (!$lock->get()) {
            Log::warning("ProcessGradingJob: Submission {$this->submissionId} is currently being processed by another worker. Skipping duplicate run.");
            return;
        }

        try {
            $result = $orchestrator->evaluateSubmission($submission, $submission->student_id);
        } finally {
            $lock->release();
        }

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
        $failed = Submission::find($this->submissionId);
        $failed?->update(['status' => 'grading_failed']);
        if ($failed) {
            try {
                event(new GradingStatusUpdated($failed));
            } catch (\Throwable $e) {
                Log::debug('ProcessGradingJob: Broadcast skipped: ' . $e->getMessage());
            }
        }
    }
}
