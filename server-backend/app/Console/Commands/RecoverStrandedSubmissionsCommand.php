<?php

namespace App\Console\Commands;

use App\Jobs\ProcessGradingJob;
use App\Models\AuditLog;
use App\Models\Submission;
use App\Support\AssessmentState;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class RecoverStrandedSubmissionsCommand extends Command
{
    protected $signature = 'saras:recover-stranded-submissions {--minutes=10 : Minimum age in minutes before a queued submission is considered stranded}';

    protected $description = 'Re-dispatch grading jobs for submissions stranded in queued or grading_failed states';

    public function handle(): int
    {
        $retryAfter = (int) config('queue.connections.' . config('queue.default') . '.retry_after', 330);
        $minutes = max((int) ceil(($retryAfter + 30) / 60), (int) $this->option('minutes'));
        $cutoff = now()->subMinutes($minutes);

        $stranded = Submission::with('finalScore')
            ->where(function ($query) use ($cutoff) {
                $query->where('status', 'grading_failed')
                    ->orWhere(function ($q) use ($cutoff) {
                        $q->where('status', 'queued')
                            ->where('updated_at', '<=', $cutoff);
                    });
            })
            ->get();

        $recovered = 0;

        foreach ($stranded as $submission) {
            $lock = Cache::lock("grading_lock_submission_{$submission->id}", 310);
            if (!$lock->get()) {
                continue;
            }

            try {
                $claimed = DB::transaction(function () use ($submission, $cutoff) {
                    $current = Submission::with('finalScore')->whereKey($submission->id)->lockForUpdate()->firstOrFail();
                    if (!AssessmentState::mayReprocess($current)
                        || ($current->status !== 'grading_failed' && !($current->status === 'queued' && $current->updated_at <= $cutoff))) {
                        return false;
                    }
                    $priorAttempts = AuditLog::where('resource_type', 'Submission')->where('resource_id', $current->id)
                        ->where('action', 'recover_stranded_submission')->count();
                    if ($priorAttempts >= 3 || !$current->files()->exists()) {
                        return false;
                    }
                    $oldStatus = $current->status;
                    $current->status = 'queued';
                    $current->updated_at = now();
                    $current->save();
                    AuditLog::create([
                        'user_id' => $current->student_id,
                        'action' => 'recover_stranded_submission',
                        'resource_type' => 'Submission',
                        'resource_id' => $current->id,
                        'old_values' => ['status' => $oldStatus],
                        'new_values' => ['status' => 'queued', 'recovery_attempt' => $priorAttempts + 1],
                    ]);
                    return true;
                });
            } finally {
                $lock->release();
            }
            if (!$claimed) {
                continue;
            }
            try {
                ProcessGradingJob::dispatch((int) $submission->id);
                $recovered++;
            } catch (\Throwable $e) {
                Log::error("RecoverStrandedSubmissionsCommand: Failed to recover submission {$submission->id}: " . $e->getMessage());
                Submission::whereKey($submission->id)->where('status', 'queued')->update(['status' => 'grading_failed']);
            }
        }

        $this->info("Recovered {$recovered} stranded submission(s).");

        return self::SUCCESS;
    }
}
