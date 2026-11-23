<?php

namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\Submission;
use App\Services\CriterionScoringService;
use App\Services\EvaluationOrchestratorService;
use App\Support\ItemizedScores;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class GradingController extends Controller
{
    public function __construct(
        protected EvaluationOrchestratorService $orchestrator,
        protected CriterionScoringService $criterionScoring,
    ) {}

    public function runChecks($id)
    {
        $this->requirePipelineExecutionAccess();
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
        $this->requirePipelineExecutionAccess();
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

    public function startGrading($id)
    {
        $this->requirePipelineExecutionAccess();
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
        $submission = Submission::with('exam.revalidaCycle', 'deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $itemized = ItemizedScores::formatForSubmission($submission);

        return response()->json([
            'status'           => $submission->status,
            'checks'           => $submission->deterministicChecks,
            'ai'               => $submission->aiAssessment,
            'final_score'      => $submission->finalScore,
            'itemized_scoring' => $itemized,
            'criterion_scores' => $itemized['criteria'],
        ]);
    }

    public function confirmScore(Request $request, $id)
    {
        $this->requireProctorScoringAccess();

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $request->validate([
            'faculty_score'       => 'sometimes|numeric|min:0|max:100',
            'proctor_score'       => 'sometimes|numeric|min:0|max:100',
            'criteria_scores'     => 'nullable|array',
            'feedback'            => 'nullable|string|max:10000',
            'remark'              => 'nullable|string|max:2000',
            'justification'       => 'nullable|string|max:2000',
            'supporting_evidence' => 'nullable',
        ]);

        $finalScore = $this->criterionScoring->adjudicateSubmission(
            $submission,
            $request,
            (int) auth('api')->id(),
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
        ]);
    }

    private function requireProctorScoringAccess(): void
    {
        $user = auth('api')->user();
        abort_unless(
            $user && ProctorAccess::canAwardGrades($user),
            403,
            'Only authorized Proctor Evaluators can perform academic scoring actions. EDP personnel and oversight roles cannot independently award grades.'
        );
    }

    private function requirePipelineExecutionAccess(): void
    {
        $user = auth('api')->user();
        abort_unless(
            $user && (ProctorAccess::isProctor($user) || ProctorAccess::isAdministrator($user)),
            403,
            'Only authorized Proctor Evaluators or technical platform operators can run evaluation checks.'
        );
    }
}
