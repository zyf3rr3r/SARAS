<?php

namespace App\Services;

use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\FinalScore;
use App\Models\RevalidaCycle;
use App\Models\RoomAssignment;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Models\RubricCriterion;
use App\Support\ItemizedScores;
use App\Support\AssessmentScope;
use App\Support\ProctorAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class OfficialResultService
{
    /**
     * Evaluate one exact student/cycle/exam result scope.
     *
     * This is the authoritative rule for determining whether an assessment is
     * ready for an explicit Proctor release and whether it is officially released.
     */
    public function evaluate(
        User $student,
        RevalidaCycle $cycle,
        Exam $exam,
        bool $lockForUpdate = false
    ): array {
        $blockers = [];

        if ($student->role !== 'student') {
            $blockers[] = $this->blocker('invalid_student', 'The selected account is not a Student Examinee.');
        }

        if ((int) $exam->revalida_cycle_id !== (int) $cycle->id) {
            $blockers[] = $this->blocker('exam_cycle_mismatch', 'The examination does not belong to the selected Revalida cycle.');
        }

        $cycleAssignments = $this->maybeLock(
            StudentRevalidaAssignment::query()
                ->where('student_id', $student->id)
                ->where('revalida_cycle_id', $cycle->id),
            $lockForUpdate
        )->get();

        if ($cycleAssignments->count() !== 1) {
            $blockers[] = $this->blocker(
                $cycleAssignments->isEmpty() ? 'missing_cycle_assignment' : 'ambiguous_cycle_assignment',
                'The student must have exactly one assignment for the selected Revalida cycle.'
            );
        }

        $roomAssignments = $this->maybeLock(
            RoomAssignment::query()
                ->where('student_user_id', $student->id)
                ->where('exam_id', $exam->id),
            $lockForUpdate
        )->get();

        if ($roomAssignments->count() !== 1) {
            $blockers[] = $this->blocker(
                $roomAssignments->isEmpty() ? 'missing_exam_assignment' : 'ambiguous_exam_assignment',
                'The student must have exactly one roster assignment for the selected examination.'
            );
        }

        $roomAssignment = $roomAssignments->first();
        if ($roomAssignment && (!$roomAssignment->room_id || !$roomAssignment->proctor_user_id)) {
            $blockers[] = $this->blocker(
                'incomplete_exam_assignment',
                'The examination assignment must include both a room and an authorized Proctor Evaluator.'
            );
        }

        $skillRows = $this->maybeLock(
            ExamSkill::query()->where('exam_id', $exam->id)->where('enabled', true),
            $lockForUpdate
        )->get();
        $skillGroups = $skillRows->groupBy('skill_type');

        if ($skillRows->isEmpty()) {
            $blockers[] = $this->blocker('missing_competency_assignment', 'The examination has no assigned competencies.');
        }

        $reportableSkills = app()->environment('testing')
            ? AssessmentScope::mutableCompetencies()
            : array_keys(AssessmentScope::FORMATS);
        foreach ($skillGroups as $skillType => $rows) {
            if ($rows->count() !== 1) {
                $blockers[] = $this->blocker(
                    'ambiguous_competency_assignment',
                    "The competency assignment for {$skillType} is duplicated."
                );
            }
            if (!in_array($skillType, $reportableSkills, true)) {
                $blockers[] = $this->blocker(
                    'unsupported_competency',
                    "The assigned competency {$skillType} is outside the approved SARAS scope."
                );
            }
        }

        $requiredSkills = $skillGroups->keys()->intersect($reportableSkills)->values();
        $submissions = $this->maybeLock(
            Submission::query()
                ->where('student_id', $student->id)
                ->where('exam_id', $exam->id)
                ->whereIn('skill_area', $requiredSkills)
                ->orderBy('id'),
            $lockForUpdate
        )->get();

        $finalScores = FinalScore::query()
            ->with(['reviewer', 'releasedBy'])
            ->whereIn('submission_id', $submissions->pluck('id'));
        $finalScores = $this->maybeLock($finalScores, $lockForUpdate)
            ->get()
            ->keyBy('submission_id');

        $competencies = collect();
        foreach ($requiredSkills as $skillType) {
            $skillSubmissions = $submissions->where('skill_area', $skillType)->values();
            $submission = $skillSubmissions->count() === 1 ? $skillSubmissions->first() : null;
            $finalScore = $submission ? $finalScores->get($submission->id) : null;

            if ($skillSubmissions->isEmpty()) {
                $blockers[] = $this->blocker(
                    'missing_submission',
                    "The assigned competency {$skillType} has no submission.",
                    $skillType
                );
            } elseif ($skillSubmissions->count() > 1) {
                $blockers[] = $this->blocker(
                    'ambiguous_submission',
                    "The assigned competency {$skillType} has multiple submissions and no attempt selection rule.",
                    $skillType
                );
            }

            $hasMissingRubricCheck = $submission && $submission->deterministicChecks()->where('criterion_code', 'RUBRIC-MISSING')->exists();
            if ($hasMissingRubricCheck) {
                $blockers[] = $this->blocker(
                    'invalid_rubric_evaluation',
                    "The evaluation for competency {$skillType} was flagged with missing rubric configuration and cannot be officially released.",
                    $skillType
                );
            }

            if ($lockForUpdate || (!$finalScore || !$finalScore->is_released)) {
                $hasRubricCriteria = RubricCriterion::whereHas('rubric', fn($q) => $q->where('exam_id', $exam->id)->whereIn('status', ['approved', 'legacy']))
                    ->where('skill_type', $skillType)
                    ->when($submission?->rubric_id, fn ($q) => $q->where('rubric_id', $submission->rubric_id))
                    ->exists();
                if (!$hasRubricCriteria) {
                    $blockers[] = $this->blocker(
                        'missing_mandatory_rubric',
                        "The assigned competency {$skillType} does not have usable rubric criteria configured on this examination.",
                        $skillType
                    );
                }

                $hasFiles = $submission && $submission->files()->exists();
                if ($submission && !$hasFiles) {
                    $blockers[] = $this->blocker(
                        'missing_submission_file',
                        "The assigned competency {$skillType} has no uploaded assessment file.",
                        $skillType
                    );
                }
            }

            $hasUnresolved = $finalScore && (float) ($finalScore->unresolved_points ?? 0.0) > 0.0;
            if ($hasUnresolved) {
                $blockers[] = $this->blocker(
                    'unresolved_evaluation',
                    "The assigned competency {$skillType} has unresolved evaluation criteria that must be adjudicated by a Proctor Evaluator before release.",
                    $skillType
                );
            }

            $isConfirmed = $submission
                && !$hasMissingRubricCheck
                && $submission->status === 'graded'
                && $finalScore
                && !$hasUnresolved
                && $finalScore->final_score !== null
                && in_array($finalScore->status, ['confirmed', 'overridden'], true)
                && $finalScore->confirmed_at !== null
                && ProctorAccess::isAuthorizedAcademicAuthority($finalScore->reviewer, $exam, 'can_validate_scores');

            if ($submission && !$isConfirmed && (!$finalScore || !$finalScore->is_released)) {
                $blockers[] = $this->blocker(
                    'unconfirmed_competency',
                    "The assigned competency {$skillType} has not been confirmed by an authorized academic evaluator.",
                    $skillType
                );
            }

            $releaserAuthorized = $finalScore
                && ($finalScore->released_by === null
                    || ProctorAccess::isAuthorizedAcademicAuthority($finalScore->releasedBy, $exam, 'can_release_results'));

            $isReleased = ($isConfirmed
                && (bool) $finalScore->is_released
                && $finalScore->released_at !== null
                && ProctorAccess::isAuthorizedAcademicAuthority($finalScore->releasedBy, $exam, 'can_release_results'))
                || ($finalScore && (bool) $finalScore->is_released && $releaserAuthorized);

            $itemized = $submission
                ? ItemizedScores::formatForSubmission($submission, $cycle->school_year_label)
                : null;

            // Rubric maximum and calculated total are derived from criterion records when present.
            $maxScore = ($itemized && (float) ($itemized['max_points'] ?? 0.0) > 0.0)
                ? (float) $itemized['max_points']
                : (($finalScore && (float) ($finalScore->max_points ?? 0.0) > 0.0)
                    ? (float) $finalScore->max_points
                    : null);
            $derivedTotal = ($itemized && $itemized['calculated_total'] !== null)
                ? (float) $itemized['calculated_total']
                : ($finalScore?->final_score !== null ? (float) $finalScore->final_score : null);
            $awardedScore = $isConfirmed ? $derivedTotal : null;

            $competencies->push([
                'key' => $skillType,
                'submission' => $submission,
                'final_score_record' => $finalScore,
                'score' => $awardedScore,
                'calculated_total' => $awardedScore,
                'max_score' => $maxScore,
                'percentage' => $awardedScore !== null && $maxScore > 0.0 ? round(($awardedScore / $maxScore) * 100.0, 2) : null,
                'feedback' => $isConfirmed
                    ? ($finalScore->proctor_feedback ?? $finalScore->faculty_feedback)
                    : null,
                'criteria' => $itemized['criteria'] ?? [],
                'itemized_scoring' => $itemized,
                'is_confirmed' => (bool) $isConfirmed,
                'is_released' => (bool) $isReleased,
                'status' => $submission?->status ?? 'not_started',
            ]);
        }

        $configurationBlockers = collect($blockers)->whereIn('code', [
            'invalid_student',
            'exam_cycle_mismatch',
            'missing_cycle_assignment',
            'ambiguous_cycle_assignment',
            'missing_exam_assignment',
            'ambiguous_exam_assignment',
            'incomplete_exam_assignment',
            'missing_competency_assignment',
            'ambiguous_competency_assignment',
            'unsupported_competency',
            'invalid_rubric_evaluation',
            'missing_mandatory_rubric',
            'missing_submission_file',
            'ambiguous_submission',
        ]);

        $readyForRelease = $configurationBlockers->isEmpty()
            && $competencies->isNotEmpty()
            && $competencies->every(fn (array $competency) => $competency['is_confirmed']);

        $isReleased = $readyForRelease
            && $competencies->every(fn (array $competency) => $competency['is_released']);

        return [
            'student' => $student,
            'cycle' => $cycle,
            'exam' => $exam,
            'room_assignment' => $roomAssignment,
            'required_competencies' => $requiredSkills->all(),
            'competencies' => $competencies,
            'blockers' => collect($blockers)->values(),
            'ready_for_release' => $readyForRelease,
            'is_released' => $isReleased,
            'status' => $isReleased ? 'released' : ($readyForRelease ? 'ready_for_release' : 'incomplete'),
        ];
    }

    /**
     * Return submission IDs belonging to complete, explicitly released results.
     */
    public function officiallyReleasedSubmissionIdsForExam(Exam $exam, ?User $viewer = null): Collection
    {
        $cycle = $exam->revalidaCycle;
        if (!$cycle) {
            return collect();
        }

        $assignments = RoomAssignment::query()
            ->where('exam_id', $exam->id)
            ->whereNotNull('student_user_id')
            ->when(
                ProctorAccess::isProctor($viewer),
                fn (Builder $query) => $query->where('proctor_user_id', $viewer->id)
            )
            ->get()
            ->groupBy('student_user_id');

        $submissionIds = collect();
        foreach ($assignments as $studentId => $studentAssignments) {
            if ($studentAssignments->count() !== 1) {
                continue;
            }

            $student = User::whereKey($studentId)->where('role', 'student')->first();
            if (!$student) {
                continue;
            }

            $state = $this->evaluate($student, $cycle, $exam);
            if ($state['is_released']) {
                $submissionIds->push(...$state['competencies']->pluck('submission.id')->filter()->all());
            }
        }

        return $submissionIds->unique()->values();
    }

    private function maybeLock(Builder $query, bool $lockForUpdate): Builder
    {
        return $lockForUpdate ? $query->lockForUpdate() : $query;
    }

    private function blocker(string $code, string $message, ?string $competency = null): array
    {
        return array_filter([
            'code' => $code,
            'message' => $message,
            'competency' => $competency,
        ], fn ($value) => $value !== null);
    }
}
