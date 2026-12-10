<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\Submission;

final class AcademicRevision
{
    public static function current(Submission $submission): string
    {
        $lastAction = AuditLog::query()
            ->where('resource_type', 'Submission')
            ->where('resource_id', $submission->id)
            ->max('id');

        return hash('sha256', implode(':', [
            $submission->id,
            $submission->status,
            $submission->rubric_id,
            $lastAction,
            (int) $submission->finalScore?->is_released,
        ]));
    }
}
