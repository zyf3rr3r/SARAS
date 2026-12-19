<?php

namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\AiEvaluationAttempt;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\Submission;
use App\Services\CriterionScoringService;
use App\Services\EvaluationOrchestratorService;
use App\Support\ItemizedScores;
use App\Support\AssessmentState;
use App\Support\AssessmentScope;
use App\Support\ProctorAccess;
use App\Support\StudentResultVisibility;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class GradingController extends Controller
{
    public function __construct(
        protected EvaluationOrchestratorService $orchestrator,
        protected CriterionScoringService $criterionScoring,
    ) {}

    public function runChecks($id)
    {
        $user = auth('api')->user();
        $submission = Submission::with('files', 'exam', 'finalScore')->findOrFail($id);
        abort_unless(
            ProctorAccess::canRunPipelineForSubmission($user, $submission),
            403,
            'Only authorized Proctor Evaluators or technical platform operators can run evaluation checks.'
        );
        $this->assertMutableForAutomatedPipeline($submission);

        $results = $this->withLockedPipeline($submission, $user, fn ($locked) => $this->orchestrator->runDeterministicChecks($locked, $user->id));

        return response()->json([
            'message' => 'Deterministic checks completed',
            'checks'  => $results,
        ]);
    }

    public function getChecks($id)
    {
        $user = auth('api')->user();
        abort_if(!$user || ProctorAccess::isStudent($user), 403, 'Detailed deterministic check evidence is restricted to authorized evaluators.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);
        return response()->json(DeterministicCheck::where('submission_id', $id)->get());
    }

    public function runAiAssessment($id)
    {
        $user = auth('api')->user();
        $submission = Submission::with('files', 'deterministicChecks', 'exam', 'finalScore')->findOrFail($id);
        abort_unless(
            ProctorAccess::canRunPipelineForSubmission($user, $submission),
            403,
            'Only authorized Proctor Evaluators or technical platform operators can run AI evaluations.'
        );
        $this->assertMutableForAutomatedPipeline($submission);

        $assessment = $this->withLockedPipeline($submission, $user, fn ($locked) => $this->orchestrator->runAiAssessment($locked, $user->id, 'api'));

        return response()->json($assessment);
    }

    public function getAiAssessment($id)
    {
        $user = auth('api')->user();
        abort_if(!$user || ProctorAccess::isStudent($user), 403, 'Internal AI rubric recommendations are restricted to authorized evaluators.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);
        return response()->json(AiAssessment::where('submission_id', $id)->firstOrFail());
    }

    public function getAiAttempts($id)
    {
        $user = auth('api')->user();
        abort_if(!$user || ProctorAccess::isStudent($user), 403, 'Internal AI evaluation provenance is restricted to authorized evaluators.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);

        return response()->json(
            AiEvaluationAttempt::where('submission_id', $submission->id)
                ->orderBy('attempt_number')
                ->get()
        );
    }

    public function startGrading(Request $request, $id)
    {
        $user = auth('api')->user();
        $submission = Submission::with('exam', 'finalScore')->findOrFail($id);
        abort_unless(
            ProctorAccess::canRunPipelineForSubmission($user, $submission),
            403,
            'Only authorized Proctor Evaluators or technical platform operators can dispatch grading.'
        );

        $lockedOutcome = DB::transaction(function () use ($request, $user, $id) {
            $locked = Submission::with('finalScore')->whereKey($id)->lockForUpdate()->firstOrFail();
            abort_unless(ProctorAccess::canRunPipelineForSubmission($user->fresh(), $locked), 403);
            abort_unless(AssessmentScope::allows($locked->skill_area), 422, 'This competency is read-only.');

            if (!AssessmentState::mayReprocess($locked)) {
                return ['blocked' => 'locked', 'status' => $locked->status];
            }

            if (in_array($locked->status, AssessmentState::PROCESSING, true)) {
                return ['blocked' => 'in_progress', 'status' => $locked->status];
            }

            $oldStatus = $locked->status;
            $locked->update(['status' => 'queued']);

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'start_grading',
                'resource_type' => 'Submission',
                'resource_id'   => $locked->id,
                'exam_id'       => $locked->exam_id,
                'old_values'    => ['status' => $oldStatus],
                'new_values'    => ['status' => 'queued'],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return ['blocked' => null, 'submission' => $locked];
        });

        if ($lockedOutcome['blocked'] === 'locked') {
            return response()->json([
                'error'   => 'Academic Record Locked',
                'message' => 'Confirmed or officially released academic evaluations cannot be overwritten or reprocessed by automated pipelines.',
                'status'  => $lockedOutcome['status'],
            ], 403);
        }

        if ($lockedOutcome['blocked'] === 'in_progress') {
            return response()->json([
                'message' => 'Grading already in progress.',
                'status'  => $lockedOutcome['status'],
            ], 409);
        }

        $queuedSubmission = $lockedOutcome['submission'];

        try {
            event(new GradingStatusUpdated($queuedSubmission));
        } catch (\Throwable $e) {
            Log::debug('Broadcast skipped: ' . $e->getMessage());
        }

        ProcessGradingJob::dispatch((int) $queuedSubmission->id);

        return response()->json([
            'message' => 'Grading queued. Poll /grading/' . $id . '/status for progress.',
            'status'  => 'queued',
        ], 202);
    }

    public function gradingStatus($id)
    {
        $user = auth('api')->user();
        $submission = Submission::with('exam.revalidaCycle', 'student', 'deterministicChecks', 'aiAssessment', 'finalScore.reviewer', 'finalScore.releasedBy')->findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);

        return response()->json(StudentResultVisibility::serializeGradingStatusForViewer($submission, $user));
    }

    public function confirmScore(Request $request, $id)
    {
        $user = auth('api')->user();
        $submission = Submission::with('exam')->findOrFail($id);

        abort_unless(
            ProctorAccess::canValidateSubmissionScores($user, $submission),
            403,
            'Only assigned Proctor Evaluators or institutionally authorized Deans/Program Chairs with validation permission can confirm academic scores.'
        );

        $isModifyingScore = $request->has('faculty_score')
            || $request->has('proctor_score')
            || $request->has('criteria_scores')
            || $request->has('criterion_scores');
        if ($isModifyingScore && !ProctorAccess::canModifySubmissionScores($user, $submission)) {
            abort(403, 'Modifying criterion-level or total scores requires explicit score modification authority.');
        }

        $request->validate([
            'faculty_score'       => 'sometimes|numeric|min:0|max:100',
            'proctor_score'       => 'sometimes|numeric|min:0|max:100',
            'criteria_scores'     => 'nullable|array',
            'criterion_scores'    => 'nullable|array',
            'feedback'            => 'nullable|string|max:10000',
            'remark'              => 'nullable|string|max:2000',
            'justification'       => 'nullable|string|max:2000',
            'supporting_evidence' => 'nullable',
        ]);

        $finalScore = $this->criterionScoring->adjudicateSubmission(
            $submission,
            $request,
            (int) $user->id,
            'confirm_score',
            false
        );

        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug('Broadcast skipped: ' . $e->getMessage());
        }

        return response()->json([
            'message'          => 'Score confirmed. The result has not been released.',
            'final_score'      => $finalScore,
            'itemized_scoring' => ItemizedScores::formatForSubmission($submission->fresh()),
            'review_revision' => \App\Support\AcademicRevision::current($submission->fresh()),
        ]);
    }

    private function assertMutableForAutomatedPipeline(Submission $submission): void
    {
        abort_if(
            !AssessmentState::mayReprocess($submission),
            403,
            'Confirmed or officially released academic evaluations are locked and cannot be overwritten by automated pipelines.'
        );
    }

    private function withLockedPipeline(Submission $submission, $user, callable $operation): mixed
    {
        return DB::transaction(function () use ($submission, $user, $operation) {
            $locked = Submission::with('finalScore')->whereKey($submission->id)->lockForUpdate()->firstOrFail();
            abort_unless(ProctorAccess::canRunPipelineForSubmission($user->fresh(), $locked), 403);
            $this->assertMutableForAutomatedPipeline($locked);
            abort_if(in_array($locked->status, ['queued', 'processing', 'checking', 'ai_grading'], true), 409, 'Grading is already in progress.');
            return $operation($locked);
        });
    }
}
