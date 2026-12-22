<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\RubricCriterion;
use App\Models\ScoreAdjustmentHistory;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use App\Models\RoomAssignment;
use App\Models\User;
use App\Support\AcademicRevision;
use App\Support\AssessmentScope;
use App\Support\AssessmentState;
use App\Support\ItemizedScores;
use App\Support\ProctorAccess;
use App\Support\ScoreEditRemark;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CriterionScoringService
{
    /**
     * Adjudicate or confirm criterion-level scores for a submission and derive its authoritative FinalScore total.
     */
    public function adjudicateSubmission(
        Submission $submission,
        Request $request,
        int $evaluatorId,
        string $auditAction = 'proctor_validation',
        bool $isUpdate = false
    ): FinalScore {
        $existingFinal = FinalScore::where('submission_id', $submission->id)->first();
        abort_if(
            (bool) ($existingFinal?->is_released ?? false),
            409,
            'Officially released academic results are locked and cannot be overwritten directly.'
        );

        $hasMissingRubricCheck = $submission->deterministicChecks()->where('criterion_code', 'RUBRIC-MISSING')->exists();
        abort_if(
            $hasMissingRubricCheck,
            422,
            'Cannot confirm evaluation: this submission was evaluated without approved rubric criteria and must be re-evaluated against a valid rubric.'
        );

        if ((!$isUpdate || $submission->deterministicChecks()->exists()) && !$submission->files()->exists()) {
            abort(422, 'Cannot confirm evaluation: this competency has no submitted assessment file.');
        }

        $hasRubricCriteria = RubricCriterion::whereHas(
            'rubric',
            fn ($q) => $q->where('exam_id', $submission->exam_id)->whereIn('status', ['approved', 'legacy'])
                ->when($submission->rubric_id, fn ($q) => $q->whereKey($submission->rubric_id))
        )
            ->where('skill_type', $submission->skill_area)
            ->exists();

        if ((!$isUpdate || $submission->deterministicChecks()->exists()) && !$hasRubricCriteria) {
            abort(422, 'Cannot confirm evaluation: mandatory rubric criteria are not configured for this examination competency.');
        }

        return DB::transaction(function () use ($submission, $request, $evaluatorId, $auditAction, $isUpdate) {
            if (DB::getDriverName() === 'sqlite') {
                // SQLite ignores lockForUpdate(). Reserve the writer before reading the revision without changing any rows.
                DB::statement('UPDATE submissions SET id = id WHERE 0');
            }

            $evaluator = User::whereKey($evaluatorId)->lockForUpdate()->firstOrFail();
            $scopes = $evaluator->accessScopes()->lockForUpdate()->get();
            $assignments = RoomAssignment::where('exam_id', $submission->exam_id)
                ->where('student_user_id', $submission->student_id)->lockForUpdate()->get();
            $submission = Submission::with(['exam', 'finalScore'])->whereKey($submission->id)->lockForUpdate()->firstOrFail();
            abort_unless(AssessmentScope::allows($submission->skill_area), 422, 'This competency is read-only.');
            $allowValidation = ProctorAccess::canValidateSubmissionScores($evaluator, $submission);
            $canModify = ProctorAccess::canModifySubmissionScores($evaluator, $submission);
            abort_unless($isUpdate ? $canModify : $allowValidation, 403);
            abort_if(in_array($submission->status, AssessmentState::PROCESSING, true), 409, 'Grading is in progress. Refresh the assessment before continuing.');
            $expectedRevision = $request->input('review_revision');
            $testCompatibility = app()->environment('testing') && config('saras.allow_legacy_review_fixture') === true;
            abort_if(
                (!$testCompatibility || $expectedRevision !== null) &&
                (!is_string($expectedRevision) || !hash_equals(AcademicRevision::current($submission), $expectedRevision)),
                409,
                'This assessment has changed. Refresh before reviewing it again.'
            );

            FinalScore::firstOrCreate(
                ['submission_id' => $submission->id],
                ['status' => 'provisional']
            );
            $finalScore = FinalScore::where('submission_id', $submission->id)->lockForUpdate()->firstOrFail();
            abort_if(
                (bool) $finalScore->is_released,
                409,
                'Officially released academic results are locked and cannot be overwritten directly.'
            );
            $criterionRows = ItemizedScores::ensureForSubmission($submission);

            $globalJustification = trim((string) ($request->input('justification') ?? $request->input('remark') ?? ''));
            $globalEvidence = $request->input('supporting_evidence');
            $globalEvidenceStr = is_array($globalEvidence)
                ? json_encode($globalEvidence)
                : (trim((string) ($globalEvidence ?? '')) ?: null);

            $feedback = $request->input(
                'proctor_feedback',
                $request->input('faculty_feedback', $request->input('feedback'))
            );

            $suppliedCriteriaScores = $request->input('criteria_scores', $request->input('criterion_scores'));
            $suppliedTotal = $request->input('proctor_score', $request->input('faculty_score'));

            $hasUnresolved = (float) ($finalScore->unresolved_points ?? 0.0) > 0.0
                || $criterionRows->contains(fn (SubmissionCriterionScore $r) => $r->awarded_points === null);

            if ($hasUnresolved && $globalJustification === '' && empty($suppliedCriteriaScores)) {
                abort(422, 'A mandatory justification/remark is required when adjudicating unresolved evaluation criteria.');
            }

            $oldValues = $finalScore->only([
                'awarded_points', 'max_points', 'unresolved_points',
                'proctor_score', 'faculty_score', 'final_score', 'percentage_score',
                'proctor_feedback', 'faculty_feedback', 'reviewed_by', 'status',
                'confirmed_at', 'is_released', 'released_at', 'released_by',
            ]);

            $anyCriterionChanged = false;
            $primaryChangedCriterionId = null;
            $adjustments = [];
            $seenCriteria = [];

            if (is_array($suppliedCriteriaScores) && !empty($suppliedCriteriaScores)) {
                $expectedSum = 0.0;
                foreach ($suppliedCriteriaScores as $entry) {
                    abort_unless(is_array($entry), 422, 'Each criterion score must be an object.');
                    $cId = $entry['rubric_criterion_id'] ?? $entry['criterion_id'] ?? null;
                    $cCode = $entry['criterion_code'] ?? null;

                    /** @var SubmissionCriterionScore|null $row */
                    $row = $cId !== null
                        ? $criterionRows->firstWhere('rubric_criterion_id', $cId)
                            ?? $criterionRows->whereNull('rubric_criterion_id')->firstWhere('id', $cId)
                        : ($cCode !== null ? $criterionRows->firstWhere('criterion_code', $cCode) : null);

                    abort_if(!$row || isset($seenCriteria[$row->id]), 422, 'Every supplied criterion must belong to this submission and appear only once.');
                    $seenCriteria[$row->id] = true;

                    $newPts = $entry['awarded_points'] ?? $entry['score'] ?? $entry['points'] ?? null;
                    abort_if($newPts === null || !is_numeric($newPts), 422, "A numeric score is required for criterion '{$row->criterion_name}'.");
                    $newPtsFloat = round((float) $newPts, 2);

                    abort_if(
                        $newPtsFloat < 0.0 || $newPtsFloat > (float) $row->max_points,
                        422,
                        "Awarded points for '{$row->criterion_name}' must be between 0 and {$row->max_points}."
                    );

                    $expectedSum += $newPtsFloat;
                    $prevPts = $row->awarded_points;
                    $changed = $prevPts === null || round((float) $prevPts, 2) !== $newPtsFloat;

                    $entryJustification = trim((string) ($entry['justification'] ?? $entry['remark'] ?? $globalJustification));
                    $entryEvidence = $entry['supporting_evidence'] ?? $globalEvidenceStr;
                    if (is_array($entryEvidence)) {
                        $entryEvidence = json_encode($entryEvidence);
                    } else {
                        $entryEvidence = trim((string) ($entryEvidence ?? '')) ?: null;
                    }

                    if ($changed) {
                        abort_unless($canModify, 403, 'Changing awarded points requires score modification authority.');
                        if ($entryJustification === '') {
                            $msg = "A mandatory justification is required when adjusting criterion '{$row->criterion_name}'.";
                            throw ValidationException::withMessages([
                                'remark'        => [$msg],
                                'justification' => [$msg],
                            ]);
                        }
                        $anyCriterionChanged = true;
                        $primaryChangedCriterionId ??= ($row->rubric_criterion_id ?? $row->id);

                        $adjustments[] = ScoreAdjustmentHistory::create([
                            'submission_id'                 => $submission->id,
                            'submission_criterion_score_id' => $row->id,
                            'rubric_criterion_id'           => $row->rubric_criterion_id,
                            'criterion_code'                => $row->criterion_code,
                            'criterion_name'                => $row->criterion_name,
                            'previous_score'                => $prevPts,
                            'new_score'                     => $newPtsFloat,
                            'max_points'                    => $row->max_points,
                            'evaluator_id'                  => $evaluatorId,
                            'justification'                 => $entryJustification,
                            'supporting_evidence'           => $entryEvidence,
                            'created_at'                    => now(),
                        ])->id;
                    }

                    $row->update([
                        'awarded_points'     => $newPtsFloat,
                        'criterion_feedback' => array_key_exists('criterion_feedback', $entry)
                            ? $entry['criterion_feedback']
                            : $row->criterion_feedback,
                        'source'             => 'proctor',
                        'evaluated_by'       => $evaluatorId,
                        'evaluated_at'       => now(),
                    ]);

                    if ($changed && $row->rubric_criterion_id) {
                        DeterministicCheck::where('submission_id', $submission->id)
                            ->where('rubric_criterion_id', $row->rubric_criterion_id)
                            ->update([
                                'faculty_override_score' => $newPtsFloat,
                                'score'                  => $newPtsFloat,
                                ...DeterministicCheck::overrideLabels($newPtsFloat, (float) $row->max_points),
                            ]);
                    }
                }

                if ($suppliedTotal !== null && is_numeric($suppliedTotal)) {
                    $refreshedSum = round((float) $criterionRows->fresh()->sum('awarded_points'), 2);
                    abort_if(
                        round((float) $suppliedTotal, 2) !== $refreshedSum,
                        422,
                        'Total scores are derived from criterion records, not independently editable numbers.'
                    );
                }
            } elseif ($suppliedTotal !== null) {
                abort_if(!is_numeric($suppliedTotal) || (float) $suppliedTotal < 0 || (float) $suppliedTotal > 100, 422, 'A valid proctor score between 0 and 100 is required.');
                $maxPts = (float) ($finalScore->max_points ?? 0.0);
                if ($maxPts > 0.0 && (float) $suppliedTotal > $maxPts) {
                    abort(422, "The score cannot exceed the rubric maximum of {$finalScore->max_points} points.");
                }

                $currentDerived = ItemizedScores::deriveTotals($criterionRows);
                $targetScore = round((float) $suppliedTotal, 2);

                if ($criterionRows->count() > 1 && $currentDerived['calculated_total'] !== $targetScore) {
                    abort(
                        422,
                        'Total scores are derived from criterion records, not independently editable numbers. Provide itemized criteria_scores to adjust a multi-criterion rubric.'
                    );
                }

                $remark = ScoreEditRemark::validate($finalScore, $targetScore, $globalJustification);

                /** @var SubmissionCriterionScore|null $singleRow */
                $singleRow = $criterionRows->count() === 1 ? $criterionRows->first() : null;
                if ($singleRow) {
                    abort_if($targetScore > (float) $singleRow->max_points, 422, 'The awarded score exceeds the criterion maximum.');
                    $changed = $singleRow->awarded_points === null || round((float) $singleRow->awarded_points, 2) !== $targetScore;

                    if ($changed) {
                        abort_unless($canModify, 403, 'Changing awarded points requires score modification authority.');
                        $anyCriterionChanged = true;
                        $primaryChangedCriterionId = $singleRow->rubric_criterion_id ?? $singleRow->id;

                        $adjustments[] = ScoreAdjustmentHistory::create([
                            'submission_id'                 => $submission->id,
                            'submission_criterion_score_id' => $singleRow->id,
                            'rubric_criterion_id'           => $singleRow->rubric_criterion_id,
                            'criterion_code'                => $singleRow->criterion_code,
                            'criterion_name'                => $singleRow->criterion_name,
                            'previous_score'                => $singleRow->awarded_points,
                            'new_score'                     => $targetScore,
                            'max_points'                    => $singleRow->max_points,
                            'evaluator_id'                  => $evaluatorId,
                            'justification'                 => $remark ?? $globalJustification,
                            'supporting_evidence'           => $globalEvidenceStr,
                            'created_at'                    => now(),
                        ])->id;
                    }

                    $singleRow->update([
                        'awarded_points'     => $targetScore,
                        'criterion_feedback' => $feedback ?? $singleRow->criterion_feedback,
                        'source'             => 'proctor',
                        'evaluated_by'       => $evaluatorId,
                        'evaluated_at'       => now(),
                    ]);
                }
            } else {
                // Direct confirmation without score override: confirm existing criterion records
                abort_if(
                    $hasUnresolved && $auditAction === 'confirm_score',
                    422,
                    'Unresolved evaluation criteria require an explicit Proctor score and remark before confirmation.'
                );
                foreach ($criterionRows as $row) {
                    $row->update([
                        'evaluated_by' => $evaluatorId,
                        'evaluated_at' => now(),
                    ]);
                }
            }

            $freshCriteria = SubmissionCriterionScore::where('submission_id', $submission->id)->orderBy('id')->get();
            $derived = ItemizedScores::deriveTotals($freshCriteria);

            abort_if(
                $derived['unresolved_points'] > 0.0 && $allowValidation,
                422,
                'All rubric criteria must have awarded points before confirming the submission score.'
            );

            $derivedTotal = $derived['calculated_total'];
            abort_if($derivedTotal === null && $allowValidation, 422, 'A complete score is required before confirmation.');

            if ($allowValidation) {
                $status = ($anyCriterionChanged || $isUpdate) ? 'overridden' : 'confirmed';
                if ($auditAction === 'proctor_validation' && !$isUpdate) {
                    $status = 'confirmed';
                }
            } else {
                $status = 'provisional';
            }

            $updatePayload = [
                'rubric_id'         => $submission->rubric_id,
                'rubric_version'    => $submission->rubric_version ?? 1,
                'awarded_points'    => $derived['awarded_points'],
                'max_points'        => $derived['max_points'],
                'unresolved_points' => $derived['unresolved_points'],
                'rubric_score'      => $derived['awarded_points'],
                'proctor_score'     => $derivedTotal,
                'faculty_score'     => $derivedTotal,
                'final_score'       => $derivedTotal,
                'percentage_score'  => $derived['percentage_score'],
                'reviewed_by'       => $evaluatorId,
                'status'            => $status,
                'confirmed_at'      => $allowValidation ? now() : null,
                'is_released'       => false,
                'released_at'       => null,
                'released_by'       => null,
            ];

            if ($feedback !== null || !$isUpdate) {
                $updatePayload['proctor_feedback'] = $feedback;
                $updatePayload['faculty_feedback'] = $feedback;
            }

            $finalScore->update($updatePayload);
            $submission->update(['status' => $allowValidation ? 'graded' : 'provisional']);

            AuditLog::create([
                'user_id'             => $evaluatorId,
                'action'              => $auditAction,
                'resource_type'       => 'Submission',
                'resource_id'         => $submission->id,
                'criterion_id'        => $primaryChangedCriterionId,
                'old_values'          => $oldValues,
                'new_values'          => [...$finalScore->fresh()->only([
                    'awarded_points', 'max_points', 'unresolved_points',
                    'proctor_score', 'faculty_score', 'final_score', 'percentage_score',
                    'proctor_feedback', 'faculty_feedback', 'reviewed_by', 'status',
                    'confirmed_at', 'is_released', 'released_at', 'released_by',
                ]),
                    'adjustment_ids' => $adjustments,
                    'evaluator_role' => $evaluator->role,
                    'authorization_scope' => [
                        'exam_id' => $submission->exam_id,
                        'department_id' => $submission->exam?->department_id,
                        'program_id' => $submission->exam?->program_id,
                        'proctor_assignment_ids' => $assignments->where('proctor_user_id', $evaluatorId)->pluck('id')->values()->all(),
                        'oversight_scopes' => $scopes->toArray(),
                        'can_modify_scores' => $canModify,
                        'can_validate_scores' => $allowValidation,
                    ],
                    'rubric_id' => $submission->rubric_id,
                    'rubric_version' => $submission->rubric_version,
                ],
                'remark'              => $globalJustification !== '' ? $globalJustification : null,
                'supporting_evidence' => $globalEvidenceStr,
                'ip_address'          => $request->ip(),
                'user_agent'          => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        }, 3);
    }
}
