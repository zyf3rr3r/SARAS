<?php

use App\Models\Submission;
use App\Support\ProctorAccess;
use Illuminate\Support\Facades\Broadcast;

// Grading pipeline updates for a single submission: authorized owner, assigned Proctor,
// scoped Dean/Program Chair, or EDP Administrator.
Broadcast::channel('submissions.{submissionId}', function ($user, $submissionId) {
    $submission = Submission::with('exam')->find($submissionId);
    if (!$submission || !$user) {
        return false;
    }

    return ProctorAccess::canAccessSubmission($user, $submission);
});
