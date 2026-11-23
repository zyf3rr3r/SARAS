<?php

namespace App\Support;

use App\Models\AiAssessment;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use Illuminate\Support\Collection;

class ItemizedScores
{
    public static function categoryLabel(string $skillArea): string
    {
        return match ($skillArea) {
            'word'            => 'Word Processing',
            'spreadsheet'     => 'Spreadsheet',
            'database'        => 'Database',
            'programming'     => 'Programming',
            'web_development' => 'Web Development',
            default           => ucwords(str_replace('_', ' ', $skillArea)),
        };
    }

    /**
     * Backward-compatible helper for unit tests and flat AI breakdowns,
     * enhanced to use authoritative SubmissionCriterionScore rows when persisted.
     */
    public static function forFinalScore(?FinalScore $finalScore, ?AiAssessment $assessment): ?array
    {
        if ($finalScore && $finalScore->submission_id) {
            $criterionRows = SubmissionCriterionScore::query()
                ->where('submission_id', $finalScore->submission_id)
                ->orderBy('id')
                ->get();

            if ($criterionRows->isNotEmpty() && $criterionRows->every(fn ($r) => $r->awarded_points !== null)) {
                $submission = $finalScore->relationLoaded('submission')
                    ? $finalScore->submission
                    : Submission::with('exam.revalidaCycle')->find($finalScore->submission_id);
                $cycleLabel = $submission?->exam?->revalidaCycle?->school_year_label ?? 'Unspecified Cycle';

                return $criterionRows->map(fn (SubmissionCriterionScore $row) => [
                    'criterion_id'       => $row->rubric_criterion_id ?? $row->id,
                    'criterion_code'     => $row->criterion_code,
                    'assessment_cycle'   => $cycleLabel,
                    'category'           => $row->category ?: self::categoryLabel((string) ($submission?->skill_area ?? '')),
                    'criterion'          => $row->criterion_name,
                    'description'        => $row->criterion_description ?? '',
                    'awarded_points'     => (float) $row->awarded_points,
                    'max_points'         => (float) $row->max_points,
                    'points'             => (float) $row->awarded_points,
                    'criterion_feedback' => $row->criterion_feedback,
                ])->all();
            }
        }

        $official = $finalScore?->final_score;
        $aiScore = $assessment?->score;
        $breakdown = $assessment?->rubric_breakdown;
        if (!is_numeric($official) || !is_numeric($aiScore) || !is_array($breakdown) || $breakdown === []) {
            return null;
        }

        if (!is_finite((float) $official) || !is_finite((float) $aiScore)) {
            return null;
        }

        $officialCents = (int) round((float) $official * 100);
        if ((int) round((float) $aiScore * 100) !== $officialCents) {
            return null;
        }

        $rows = [];
        $totalCents = 0;
        foreach ($breakdown as $criterion => $points) {
            $label = trim(str_replace(['_', '-'], ' ', (string) $criterion));
            if ($label === '' || !is_numeric($points) || !is_finite((float) $points) || (float) $points < 0 || (float) $points > 100) {
                return null;
            }
            $rows[] = ['criterion' => ucfirst($label), 'points' => (float) $points];
            $totalCents += (int) round((float) $points * 100);
        }

        return $totalCents === $officialCents ? $rows : null;
    }

    /**
     * Synchronize SubmissionCriterionScore records from DeterministicCheck rows and active RubricCriteria.
     */
    public static function syncFromDeterministicChecks(Submission $submission): Collection
    {
        $submission->loadMissing(['exam.revalidaCycle']);
        $checks = DeterministicCheck::where('submission_id', $submission->id)
            ->where('criterion_code', '!=', 'RUBRIC-MISSING')
            ->orderBy('id')
            ->get();

        $rubric = self::resolveRubricForSubmission($submission);
        $rubricCriteriaById = $rubric ? $rubric->criteria->keyBy('id') : collect();
        $rubricCriteriaByCode = $rubric ? $rubric->criteria->keyBy('criterion_code') : collect();

        if ($rubric && (!$submission->rubric_id || !$submission->rubric_version)) {
            $submission->update([
                'rubric_id'      => $rubric->id,
                'rubric_version' => $rubric->version ?? 1,
            ]);
        }

        $category = self::categoryLabel((string) $submission->skill_area);
        $syncedIds = [];

        foreach ($checks as $index => $check) {
            $details = is_array($check->details)
                ? $check->details
                : (json_decode((string) $check->details, true) ?? []);

            /** @var RubricCriterion|null $criterionModel */
            $criterionModel = ($check->rubric_criterion_id ? $rubricCriteriaById->get($check->rubric_criterion_id) : null)
                ?? ($check->criterion_code ? $rubricCriteriaByCode->get($check->criterion_code) : null);

            $criterionId = $criterionModel?->id ?? $check->rubric_criterion_id;
            $code = $check->criterion_code ?: ($criterionModel?->criterion_code ?: ('C' . ($index + 1)));
            $name = $criterionModel?->criteria
                ?? ($details['criterion'] ?? ucwords(str_replace(['_', '-'], ' ', (string) ($check->check_type ?: $code))));
            $description = $criterionModel?->description
                ?? ($details['description'] ?? ($details['message'] ?? null));
            $maxPoints = (float) ($check->max_score ?? $criterionModel?->max_points ?? 10.0);

            $evalStatus = strtoupper((string) ($check->evaluation_status ?? ''));
            $isUnresolved = in_array($evalStatus, ['NEEDS_REVIEW', 'ERROR'], true) || $check->score === null;
            $awarded = $isUnresolved ? null : max(0.0, min($maxPoints, (float) $check->score));
            $feedback = $details['ai_rationale'] ?? $details['message'] ?? null;

            $existing = SubmissionCriterionScore::where('submission_id', $submission->id)
                ->when($criterionId, fn ($q) => $q->where('rubric_criterion_id', $criterionId))
                ->when(!$criterionId, fn ($q) => $q->where('criterion_code', $code))
                ->first();

            if ($existing && $existing->source === 'proctor' && $existing->awarded_points !== null) {
                $syncedIds[] = $existing->id;
                continue;
            }

            $record = SubmissionCriterionScore::updateOrCreate(
                [
                    'submission_id'       => $submission->id,
                    'rubric_criterion_id' => $criterionId,
                    'criterion_code'      => $code,
                ],
                [
                    'rubric_id'             => $rubric?->id ?? $submission->rubric_id,
                    'rubric_version'        => $rubric?->version ?? $submission->rubric_version ?? 1,
                    'category'              => $category,
                    'criterion_name'        => $name,
                    'criterion_description' => $description,
                    'eval_type'             => $check->eval_type ?? $criterionModel?->eval_type ?? 'deterministic',
                    'awarded_points'        => $awarded,
                    'max_points'            => $maxPoints,
                    'criterion_feedback'    => $existing?->criterion_feedback ?? $feedback,
                    'source'                => ($check->ai_recommended_score !== null) ? 'ai_provisional' : 'deterministic',
                    'evaluated_at'          => now(),
                ]
            );

            $syncedIds[] = $record->id;
        }

        if (!empty($syncedIds)) {
            SubmissionCriterionScore::where('submission_id', $submission->id)
                ->whereNotIn('id', $syncedIds)
                ->where('source', '!=', 'proctor')
                ->delete();
        }

        return SubmissionCriterionScore::where('submission_id', $submission->id)->orderBy('id')->get();
    }

    /**
     * Ensure criterion score records exist for a submission (seeding from rubric criteria or final score if needed).
     */
    public static function ensureForSubmission(Submission $submission): Collection
    {
        $existing = SubmissionCriterionScore::where('submission_id', $submission->id)->orderBy('id')->get();
        if ($existing->isNotEmpty()) {
            return $existing;
        }

        $hasChecks = DeterministicCheck::where('submission_id', $submission->id)
            ->where('criterion_code', '!=', 'RUBRIC-MISSING')
            ->exists();
        if ($hasChecks) {
            return self::syncFromDeterministicChecks($submission);
        }

        $rubric = self::resolveRubricForSubmission($submission);
        $criteria = $rubric
            ? $rubric->criteria->where('skill_type', $submission->skill_area)->sortBy('sort_order')->values()
            : collect();

        $finalScore = FinalScore::where('submission_id', $submission->id)->first();
        $category = self::categoryLabel((string) $submission->skill_area);

        if ($criteria->isNotEmpty()) {
            $totalCriteriaMax = (float) $criteria->sum('max_points');
            $singleCriterion = $criteria->count() === 1;
            $baselineTotal = $finalScore?->final_score ?? $finalScore?->proctor_score ?? $finalScore?->faculty_score ?? $finalScore?->ai_score;

            foreach ($criteria as $idx => $criterion) {
                $maxPts = (float) ($criterion->max_points ?? 100.0);
                $awarded = null;
                if ($baselineTotal !== null) {
                    if ($singleCriterion) {
                        $awarded = min($maxPts, max(0.0, (float) $baselineTotal));
                    } elseif ($totalCriteriaMax > 0) {
                        $awarded = round(((float) $baselineTotal / $totalCriteriaMax) * $maxPts, 2);
                    }
                }

                SubmissionCriterionScore::create([
                    'submission_id'         => $submission->id,
                    'rubric_id'             => $rubric->id,
                    'rubric_version'        => $rubric->version ?? 1,
                    'rubric_criterion_id'   => $criterion->id,
                    'criterion_code'        => $criterion->criterion_code ?: ('C' . ($idx + 1)),
                    'category'              => $category,
                    'criterion_name'        => $criterion->criteria,
                    'criterion_description' => $criterion->description,
                    'eval_type'             => $criterion->eval_type ?? 'deterministic',
                    'awarded_points'        => $awarded,
                    'max_points'            => $maxPts,
                    'criterion_feedback'    => $finalScore?->proctor_feedback ?? $finalScore?->faculty_feedback,
                    'source'                => $finalScore?->reviewed_by ? 'proctor' : 'deterministic',
                    'evaluated_by'          => $finalScore?->reviewed_by,
                    'evaluated_at'          => $finalScore?->confirmed_at ?? now(),
                ]);
            }

            return SubmissionCriterionScore::where('submission_id', $submission->id)->orderBy('id')->get();
        }

        if ($finalScore) {
            $maxPts = (float) (($finalScore->max_points ?? 0.0) > 0.0 ? $finalScore->max_points : 100.0);
            $awarded = $finalScore->final_score ?? $finalScore->proctor_score ?? $finalScore->faculty_score ?? $finalScore->ai_score;

            SubmissionCriterionScore::create([
                'submission_id'         => $submission->id,
                'rubric_id'             => $submission->rubric_id,
                'rubric_version'        => $submission->rubric_version ?? 1,
                'rubric_criterion_id'   => null,
                'criterion_code'        => strtoupper(substr((string) $submission->skill_area, 0, 3)) . '-01',
                'category'              => $category,
                'criterion_name'        => $category . ' Core Assessment Criterion',
                'criterion_description' => 'Evaluation of ' . strtolower($category) . ' competency output.',
                'eval_type'             => 'deterministic',
                'awarded_points'        => $awarded !== null ? (float) $awarded : null,
                'max_points'            => $maxPts,
                'criterion_feedback'    => $finalScore->proctor_feedback ?? $finalScore->faculty_feedback,
                'source'                => $finalScore->reviewed_by ? 'proctor' : 'deterministic',
                'evaluated_by'          => $finalScore->reviewed_by,
                'evaluated_at'          => $finalScore->confirmed_at ?? now(),
            ]);
        }

        return SubmissionCriterionScore::where('submission_id', $submission->id)->orderBy('id')->get();
    }

    /**
     * Derive totals strictly from SubmissionCriterionScore records.
     */
    public static function deriveTotals(Collection $criterionScores): array
    {
        $awarded = 0.0;
        $max = 0.0;
        $unresolved = 0.0;

        foreach ($criterionScores as $row) {
            $criterionMax = (float) ($row->max_points ?? 10.0);
            $max += $criterionMax;

            if ($row->awarded_points === null) {
                $unresolved += $criterionMax;
            } else {
                $bounded = max(0.0, min($criterionMax, (float) $row->awarded_points));
                $awarded += $bounded;
            }
        }

        $awarded = round($awarded, 2);
        $max = round($max, 2);
        $unresolved = round($unresolved, 2);
        $calculatedTotal = ($max > 0.0 && $unresolved == 0.0) ? $awarded : null;
        $percentage = ($max > 0.0 && $unresolved == 0.0)
            ? round(($awarded / $max) * 100.0, 2)
            : null;

        return [
            'calculated_total'  => $calculatedTotal,
            'awarded_points'    => $awarded,
            'max_points'        => $max,
            'unresolved_points' => $unresolved,
            'percentage_score'  => $percentage,
        ];
    }

    /**
     * Format itemized criterion records for API/UI/PDF consumption.
     */
    public static function formatForSubmission(Submission $submission, ?string $cycleLabel = null): array
    {
        $submission->loadMissing(['exam.revalidaCycle']);
        $rows = self::ensureForSubmission($submission);
        $totals = self::deriveTotals($rows);
        $cycle = $cycleLabel
            ?? $submission->exam?->revalidaCycle?->school_year_label
            ?? 'Unspecified Cycle';
        $category = self::categoryLabel((string) $submission->skill_area);

        $criteria = $rows->map(fn (SubmissionCriterionScore $row) => [
            'id'                 => $row->id,
            'criterion_id'       => $row->rubric_criterion_id ?? $row->id,
            'rubric_criterion_id'=> $row->rubric_criterion_id,
            'criterion_code'     => $row->criterion_code,
            'assessment_cycle'   => $cycle,
            'category'           => $row->category ?: $category,
            'criterion'          => $row->criterion_name,
            'description'        => $row->criterion_description ?? '',
            'eval_type'          => $row->eval_type,
            'awarded_points'     => $row->awarded_points !== null ? (float) $row->awarded_points : null,
            'max_points'         => (float) $row->max_points,
            'points'             => $row->awarded_points !== null ? (float) $row->awarded_points : null,
            'criterion_feedback' => $row->criterion_feedback,
            'source'             => $row->source,
        ])->values()->all();

        return [
            'assessment_cycle'  => $cycle,
            'category'          => $category,
            'rubric_id'         => $submission->rubric_id,
            'rubric_version'    => $submission->rubric_version ?? 1,
            'criteria'          => $criteria,
            'calculated_total'  => $totals['calculated_total'],
            'awarded_points'    => $totals['awarded_points'],
            'max_points'        => $totals['max_points'],
            'unresolved_points' => $totals['unresolved_points'],
            'percentage_score'  => $totals['percentage_score'],
        ];
    }

    public static function resolveRubricForSubmission(Submission $submission): ?Rubric
    {
        if ($submission->rubric_id) {
            $pinned = Rubric::with(['criteria' => fn ($q) => $q->where('skill_type', $submission->skill_area)->orderBy('sort_order')->orderBy('id')])
                ->find($submission->rubric_id);
            if ($pinned) {
                return $pinned;
            }
        }

        return Rubric::where('exam_id', $submission->exam_id)
            ->whereIn('status', ['approved', 'legacy'])
            ->whereHas('criteria', fn ($q) => $q->where('skill_type', $submission->skill_area))
            ->with(['criteria' => fn ($q) => $q->where('skill_type', $submission->skill_area)->orderBy('sort_order')->orderBy('id')])
            ->orderByDesc('version')
            ->latest('id')
            ->first();
    }
}
