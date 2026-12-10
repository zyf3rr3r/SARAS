<?php

namespace App\Support;

use App\Models\Submission;

final class AssessmentState
{
    public const PROCESSING = ['queued', 'processing', 'checking', 'ai_grading'];
    public const RECOVERABLE = ['submitted', 'queued', 'grading_failed'];

    public static function mayReprocess(Submission $submission): bool
    {
        return AssessmentScope::allows($submission->skill_area)
            && !StudentResultVisibility::isSubmissionLockedForAutomatedReprocessing($submission)
            && !$submission->finalScore?->reviewed_by;
    }
}
