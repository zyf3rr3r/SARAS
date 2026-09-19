<?php

use App\Models\Submission;
use Illuminate\Support\Facades\Broadcast;

// Grading pipeline updates for a single submission: the owning student,
// or faculty/admin/proctor who review submissions.
Broadcast::channel('submissions.{submissionId}', function ($user, $submissionId) {
    if (in_array($user->role, ['faculty', 'admin', 'proctor'], true)) {
        return true;
    }

    return (int) $user->id === (int) Submission::find($submissionId)?->student_id;
});
