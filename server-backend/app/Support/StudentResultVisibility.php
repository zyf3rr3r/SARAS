<?php

namespace App\Support;

use App\Models\Exam;
use App\Models\FinalScore;
use App\Models\Submission;
use App\Models\User;
use App\Services\OfficialResultService;

/**
 * Centralized server-side confidentiality and serialization policy for Student Examinee views.
 *
 * Guarantees that before official academic result release:
 * - No provisional/unreleased numeric scores are disclosed
 * - No internal AI recommendations, prompts, confidences, or raw rationales are disclosed
 * - No raw deterministic checker logs or hidden test cases are disclosed
 *
 * After official academic result release:
 * - Only approved academic scores, approved feedback, and student-safe itemized criteria are returned
 * - Internal AI diagnostic payloads and unrestricted deterministic checker dumps remain protected
 */
class StudentResultVisibility
{
    public static function isSubmissionLockedForAutomatedReprocessing(Submission $submission): bool
    {
        if (in_array((string) $submission->status, ['graded', 'confirmed', 'official_released'], true)) {
            return true;
        }

        $finalScore = $submission->relationLoaded('finalScore')
            ? $submission->finalScore
            : FinalScore::where('submission_id', $submission->id)->first();

        if (!$finalScore) {
            return false;
        }

        return (bool) $finalScore->is_released
            || in_array((string) $finalScore->status, ['confirmed', 'overridden'], true)
            || $finalScore->confirmed_at !== null;
    }

    /**
     * Authoritative check for whether a Student Examinee may view approved official results
     * for a given submission. Uses OfficialResultService when the exam belongs to a RevalidaCycle
     * so partial (1-of-N) releases never leak unreleased results.
     */
    public static function isOfficiallyReleasedForStudent(Submission $submission, ?User $student = null): bool
    {
        $submission->loadMissing(['finalScore.reviewer', 'finalScore.releasedBy', 'exam.revalidaCycle', 'student']);
        $finalScore = $submission->finalScore;

        if (!$finalScore || !(bool) $finalScore->is_released) {
            return false;
        }

        $targetStudent = $student ?? $submission->student;
        $exam = $submission->exam;

        if ($targetStudent && $exam && $exam->revalidaCycle) {
            $state = app(OfficialResultService::class)->evaluate($targetStudent, $exam->revalidaCycle, $exam);
            return (bool) ($state['is_released'] ?? false);
        }

        // Legacy cycle-less exam fallback: still require confirmed + released by authorized academic authority
        $reviewerOk = $exam
            ? ProctorAccess::isAuthorizedAcademicAuthority($finalScore->reviewer, $exam, 'can_validate_scores')
            : ProctorAccess::isProctor($finalScore->reviewer);
        $releaserOk = $exam
            ? ProctorAccess::isAuthorizedAcademicAuthority($finalScore->releasedBy, $exam, 'can_release_results')
            : ProctorAccess::isProctor($finalScore->releasedBy);

        return in_array((string) $finalScore->status, ['confirmed', 'overridden'], true)
            && $finalScore->confirmed_at !== null
            && $finalScore->released_at !== null
            && $reviewerOk
            && $releaserOk;
    }

    /**
     * Serialize a Submission model with strict role-based redaction for Student Examinees.
     */
    public static function serializeSubmissionForViewer(Submission $submission, ?User $viewer): array
    {
        $itemized = ItemizedScores::formatForSubmission($submission);

        if (!ProctorAccess::isStudent($viewer)) {
            $payload = $submission->toArray();
            $payload['itemized_scoring'] = $itemized;
            $payload['criterion_scores'] = $itemized['criteria'] ?? [];
            $payload['is_officially_released'] = (bool) ($submission->finalScore?->is_released ?? false);
            return $payload;
        }

        $isReleased = self::isOfficiallyReleasedForStudent($submission, $viewer);
        $payload = $submission->toArray();

        // Never expose unrestricted internal AI or deterministic checker records to students
        $payload['ai_assessment'] = null;
        $payload['ai_evaluation_attempts'] = [];
        $payload['deterministic_checks'] = [];
        $payload['is_officially_released'] = $isReleased;

        if (!$isReleased) {
            $payload['final_score'] = null;
            $payload['itemized_scoring'] = [
                'assessment_cycle' => $itemized['assessment_cycle'] ?? null,
                'category'         => $itemized['category'] ?? null,
                'calculated_total' => null,
                'awarded_points'   => null,
                'max_points'       => $itemized['max_points'] ?? null,
                'percentage_score' => null,
                'criteria'         => [],
            ];
            $payload['criterion_scores'] = [];
            return $payload;
        }

        $payload['final_score'] = self::studentSafeFinalScore($submission->finalScore);
        $safeItemized = self::studentSafeItemizedScoring($itemized);
        $payload['itemized_scoring'] = $safeItemized;
        $payload['criterion_scores'] = $safeItemized['criteria'] ?? [];

        return $payload;
    }

    /**
     * Serialize /grading-status payload with strict confidentiality for Student Examinees.
     */
    public static function serializeGradingStatusForViewer(Submission $submission, ?User $viewer): array
    {
        $itemized = ItemizedScores::formatForSubmission($submission);

        if (!ProctorAccess::isStudent($viewer)) {
            return [
                'status'           => $submission->status,
                'skill_area'       => $submission->skill_area,
                'is_released'      => (bool) ($submission->finalScore?->is_released ?? false),
                'checks'           => $submission->deterministicChecks,
                'ai'               => $submission->aiAssessment,
                'final_score'      => $submission->finalScore,
                'itemized_scoring' => $itemized,
                'criterion_scores' => $itemized['criteria'] ?? [],
            ];
        }

        $isReleased = self::isOfficiallyReleasedForStudent($submission, $viewer);
        if (!$isReleased) {
            return [
                'status'           => $submission->status,
                'skill_area'       => $submission->skill_area,
                'is_released'      => false,
                'checks'           => [],
                'ai'               => null,
                'final_score'      => null,
                'itemized_scoring' => null,
                'criterion_scores' => [],
                'message'          => 'Evaluation results remain confidential until officially validated and released by an authorized Proctor Evaluator.',
            ];
        }

        $safeItemized = self::studentSafeItemizedScoring($itemized);

        return [
            'status'           => $submission->status,
            'skill_area'       => $submission->skill_area,
            'is_released'      => true,
            'checks'           => [],
            'ai'               => null,
            'final_score'      => self::studentSafeFinalScore($submission->finalScore),
            'itemized_scoring' => $safeItemized,
            'criterion_scores' => $safeItemized['criteria'] ?? [],
        ];
    }

    public static function studentSafeFinalScore(?FinalScore $score): ?array
    {
        if (!$score) {
            return null;
        }

        return [
            'id'               => $score->id,
            'submission_id'    => $score->submission_id,
            'final_score'      => $score->final_score,
            'awarded_points'   => $score->awarded_points,
            'max_points'       => $score->max_points,
            'percentage_score' => $score->percentage_score,
            'proctor_feedback' => $score->proctor_feedback ?? $score->faculty_feedback,
            'faculty_feedback' => $score->proctor_feedback ?? $score->faculty_feedback,
            'status'           => $score->status,
            'is_released'      => (bool) $score->is_released,
            'confirmed_at'     => $score->confirmed_at,
            'released_at'      => $score->released_at,
        ];
    }

    public static function studentSafeItemizedScoring(array $itemized): array
    {
        $criteria = array_map(function (array $row) {
            return [
                'assessment_cycle'   => $row['assessment_cycle'] ?? null,
                'category'           => $row['category'] ?? null,
                'criterion_code'     => $row['criterion_code'] ?? null,
                'criterion'          => $row['criterion'] ?? null,
                'description'        => $row['description'] ?? null,
                'awarded_points'     => $row['awarded_points'] ?? null,
                'points'             => $row['points'] ?? ($row['awarded_points'] ?? null),
                'max_points'         => $row['max_points'] ?? null,
                'criterion_feedback' => $row['criterion_feedback'] ?? null,
            ];
        }, $itemized['criteria'] ?? []);

        return [
            'assessment_cycle' => $itemized['assessment_cycle'] ?? null,
            'category'         => $itemized['category'] ?? null,
            'calculated_total' => $itemized['calculated_total'] ?? null,
            'awarded_points'   => $itemized['awarded_points'] ?? null,
            'max_points'       => $itemized['max_points'] ?? null,
            'percentage_score' => $itemized['percentage_score'] ?? null,
            'criteria'         => $criteria,
        ];
    }
}
