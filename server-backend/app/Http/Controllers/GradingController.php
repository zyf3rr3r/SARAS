<?php

namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\Submission;
use App\Services\EvaluationOrchestratorService;
use App\Support\ProctorAccess;
use App\Support\ScoreEditRemark;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class GradingController extends Controller
{
    public function __construct(
        protected EvaluationOrchestratorService $orchestrator,
    ) {}

    public function runChecks($id)
    {
        $this->requireProctorScoringAccess();
        $submission = Submission::with('files', 'exam')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        $results = $this->orchestrator->runDeterministicChecks($submission, auth('api')->id());

        return response()->json([
            'message' => 'Deterministic checks completed',
            'checks'  => $results,
        ]);
    }

    public function getChecks($id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json(DeterministicCheck::where('submission_id', $id)->get());
    }

    public function runAiAssessment($id)
    {
        $this->requireProctorScoringAccess();
        $submission = Submission::with('files', 'deterministicChecks', 'exam')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        $assessment = $this->orchestrator->runAiAssessment($submission, auth('api')->id());

        return response()->json($assessment);
    }

    public function getAiAssessment($id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json(AiAssessment::where('submission_id', $id)->firstOrFail());
    }

    /**
     * Dispatch the full grading pipeline to the asynchronous queue worker.
     */
    public function startGrading($id)
    {
        $this->requireProctorScoringAccess();
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        if (in_array($submission->status, ['checking', 'checked', 'ai_grading'], true)) {
            return response()->json([
                'message' => 'Grading already in progress.',
                'status'  => $submission->status,
            ], 409);
        }

        $submission->update(['status' => 'queued']);
        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug('Broadcast skipped: ' . $e->getMessage());
        }

        ProcessGradingJob::dispatch((int) $submission->id);

        AuditLog::create([
            'user_id'       => auth('api')->id() ?? $submission->student_id,
            'action'        => 'start_grading',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
        ]);

        return response()->json([
            'message' => 'Grading queued. Poll /grading/' . $id . '/status for progress.',
            'status'  => 'queued',
        ], 202);
    }

    public function gradingStatus($id)
    {
        $submission = Submission::with('deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json([
            'status'      => $submission->status,
            'checks'      => $submission->deterministicChecks,
            'ai'          => $submission->aiAssessment,
            'final_score' => $submission->finalScore,
        ]);
    }

    public function confirmScore(Request $request, $id)
    {
        $this->requireProctorScoringAccess();

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $request->validate([
            'faculty_score' => 'sometimes|numeric|min:0|max:100',
            'feedback'      => 'nullable|string|max:10000',
            'remark'        => 'nullable|string|max:2000',
        ]);

        $hasMissingRubricCheck = $submission->deterministicChecks()->where('criterion_code', 'RUBRIC-MISSING')->exists();
        abort_if($hasMissingRubricCheck, 422, 'Cannot confirm evaluation: this submission was evaluated without approved rubric criteria and must be re-evaluated against a valid rubric.');

        if (!$submission->files()->exists()) {
            abort(422, 'Cannot confirm evaluation: this competency has no submitted assessment file.');
        }

        $hasRubricCriteria = \App\Models\RubricCriterion::whereHas('rubric', fn($q) => $q->where('exam_id', $submission->exam_id))
            ->where('skill_type', $submission->skill_area)
            ->exists();
        if (!$hasRubricCriteria) {
            abort(422, 'Cannot confirm evaluation: mandatory rubric criteria are not configured for this examination competency.');
        }

        $finalScore = DB::transaction(function () use ($request, $submission, $id) {
            $finalScore = FinalScore::where('submission_id', $id)->lockForUpdate()->firstOrFail();
            $hasUnresolved = (float) ($finalScore->unresolved_points ?? 0.0) > 0.0;

            if ($hasUnresolved && !$request->has('faculty_score')) {
                abort(422, 'Unresolved evaluation criteria require an explicit Proctor score and remark before confirmation.');
            }

            $confirmedScore = $request->faculty_score ?? $finalScore->final_score ?? $finalScore->ai_score;
            abort_if($confirmedScore === null, 422, 'A score must exist before a Proctor can confirm it.');

            if ($hasUnresolved && trim((string) $request->input('remark', '')) === '') {
                abort(422, 'A remark is required when adjudicating unresolved evaluation criteria.');
            }

            $remark = ScoreEditRemark::validate($finalScore, (float) $confirmedScore, $request->input('remark'));

            $oldValues = $finalScore->only([
                'awarded_points', 'max_points', 'unresolved_points',
                'faculty_score', 'proctor_score', 'final_score', 'percentage_score',
                'faculty_feedback', 'proctor_feedback', 'reviewed_by', 'status',
                'confirmed_at', 'is_released', 'released_at', 'released_by',
            ]);

            $maxPts = (float) ($finalScore->max_points ?? 0.0);
            $awardedPts = ($maxPts > 0.0 && (float) $confirmedScore <= $maxPts)
                ? (float) $confirmedScore
                : $finalScore->awarded_points;
            $percentage = ($maxPts > 0.0 && $awardedPts !== null)
                ? round(((float) $awardedPts / $maxPts) * 100.0, 2)
                : (float) $confirmedScore;

            $finalScore->update([
                'awarded_points'    => $awardedPts,
                'unresolved_points' => 0.0,
                'faculty_score'     => $confirmedScore,
                'proctor_score'     => $confirmedScore,
                'final_score'       => $confirmedScore,
                'percentage_score'  => $percentage,
                'faculty_feedback'  => $request->feedback,
                'proctor_feedback'  => $request->feedback,
                'reviewed_by'       => auth('api')->id(),
                'status'            => $request->has('faculty_score') ? 'overridden' : 'confirmed',
                'confirmed_at'      => now(),
                'is_released'       => false,
                'released_at'       => null,
                'released_by'       => null,
            ]);
            $submission->update(['status' => 'graded']);

            AuditLog::create([
                'user_id'       => auth('api')->id(),
                'action'        => 'confirm_score',
                'resource_type' => 'Submission',
                'resource_id'   => $submission->id,
                'old_values'    => $oldValues,
                'new_values'    => $finalScore->fresh()->only([
                    'awarded_points', 'max_points', 'unresolved_points',
                    'faculty_score', 'proctor_score', 'final_score', 'percentage_score',
                    'faculty_feedback', 'proctor_feedback', 'reviewed_by', 'status',
                    'confirmed_at', 'is_released', 'released_at', 'released_by',
                ]),
                'remark'        => $remark,
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        });

        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug('Broadcast skipped: ' . $e->getMessage());
        }

        return response()->json([
            'message'     => 'Score confirmed. The result has not been released.',
            'final_score' => $finalScore,
        ]);
    }

    private function requireProctorScoringAccess(): void
    {
        abort_unless(
            in_array(auth('api')->user()?->role, ['proctor', 'admin'], true),
            403,
            'Only authorized Proctor Evaluators or Administrators can perform academic scoring actions.'
        );
    }

    private function runWordChecks(string $filePath, int $subId, $criteria): array
    {
        return $this->orchestrator->runWordChecks($filePath, $subId, $criteria);
    }

    private function runSpreadsheetChecks(string $filePath, int $subId, $criteria): array
    {
        return $this->orchestrator->runSpreadsheetChecks($filePath, $subId, $criteria);
    }

    private function runProgrammingChecks(string $filePath, int $subId, $criteria, ?Submission $submission = null): array
    {
        return $this->orchestrator->runProgrammingChecks($filePath, $subId, $criteria, $submission);
    }

    private function runWebDevelopmentChecks(array $filePaths, int $subId, $criteria): array
    {
        return $this->orchestrator->runWebDevelopmentChecks($filePaths, $subId, $criteria);
    }

    private function runDatabaseChecks(string $filePath, int $subId, $criteria): array
    {
        return $this->orchestrator->runDatabaseChecks($filePath, $subId, $criteria);
    }
}
