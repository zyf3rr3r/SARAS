<?php

namespace App\Console\Commands;

use App\Jobs\ProcessGradingJob;
use App\Models\AuditLog;
use App\Models\Submission;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class RecoverStrandedSubmissionsCommand extends Command
{
    protected $signature = 'saras:recover-stranded-submissions {--minutes=10 : Minimum age in minutes before a queued submission is considered stranded}';

    protected $description = 'Re-dispatch grading jobs for submissions stranded in queued or grading_failed states';

    public function handle(): int
    {
        $minutes = max(1, (int) $this->option('minutes'));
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
            if ($submission->finalScore && in_array($submission->finalScore->status, ['confirmed', 'overridden'], true)) {
                continue;
            }

            try {
                $submission->update(['status' => 'queued']);
                ProcessGradingJob::dispatch((int) $submission->id);
                AuditLog::create([
                    'user_id'       => $submission->student_id,
                    'action'        => 'recover_stranded_submission',
                    'resource_type' => 'Submission',
                    'resource_id'   => $submission->id,
                    'remark'        => "Recovered stranded submission (threshold: {$minutes}m).",
                ]);
                $recovered++;
            } catch (\Throwable $e) {
                Log::error("RecoverStrandedSubmissionsCommand: Failed to recover submission {$submission->id}: " . $e->getMessage());
                $submission->update(['status' => 'grading_failed']);
            }
        }

        $this->info("Recovered {$recovered} stranded submission(s).");

        return self::SUCCESS;
    }
}
