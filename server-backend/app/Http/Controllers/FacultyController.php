<?php
namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Models\AuditLog;
use App\Models\FinalScore;
use App\Models\ScoreAdjustmentHistory;
use App\Models\Submission;
use App\Services\CriterionScoringService;
use App\Support\ItemizedScores;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;

class FacultyController extends Controller
{
    public function reviewQueue(Request $request)
    {
        $query = ProctorAccess::submissionsFor(auth('api')->user())
            ->with('student', 'exam.revalidaCycle', 'aiAssessment', 'finalScore', 'criterionScores')
            ->withCount('scoreAdjustments')
            ->whereIn('status', [
                'submitted',
                'queued',
                'checking',
                'checked',
                'ai_grading',
                'provisional',
                'flagged',
                'graded',
                'confirmed',
                'grading_failed',
            ]);

        if ($request->filled('school_year_id')) {
            $query->whereHas('exam', function ($q) use ($request) {
                $q->where('revalida_cycle_id', $request->school_year_id);
            });
        }

        $queue = $query->latest()->get();
        return response()->json($queue);
    }

    public function dashboard(Request $request)
    {
        $submissions = ProctorAccess::submissionsFor(auth('api')->user());

        if ($request->filled('school_year_id')) {
            $submissions->whereHas('exam', function ($q) use ($request) {
                $q->where('revalida_cycle_id', $request->school_year_id);
            });
        }

        return response()->json([
            'total_submissions' => (clone $submissions)->count(),
            'pending_review'    => (clone $submissions)->whereIn('status', ['submitted', 'grading_failed', 'provisional', 'flagged'])->count(),
            'graded'            => (clone $submissions)->where('status', 'graded')->count(),
            'processing'        => (clone $submissions)->whereIn('status', ['queued', 'checking', 'checked', 'ai_grading'])->count(),
        ]);
    }

    public function getReview($id)
    {
        $submission = Submission::with(
            'student',
            'exam.revalidaCycle',
            'exam.department',
            'exam.program',
            'exam.course',
            'files',
            'deterministicChecks',
            'aiAssessment',
            'finalScore'
        )->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        $itemized = ItemizedScores::formatForSubmission($submission);
        $payload = $submission->toArray();
        $payload['itemized_scoring'] = $itemized;
        $payload['criterion_scores'] = $itemized['criteria'];

        return response()->json($payload);
    }

    public function scoreHistory(Request $request, $id)
    {
        $user = auth('api')->user();
        abort_unless(
            $user && (ProctorAccess::isProctor($user) || ProctorAccess::isOversightRole($user) || ProctorAccess::isAdministrator($user)),
            403
        );
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);
        $page = max(1, (int) $request->query('page', 1));
        $perPage = 20;

        $adjustments = ScoreAdjustmentHistory::with('evaluator:id,name,role')
            ->where('submission_id', $submission->id)
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->map(function (ScoreAdjustmentHistory $adj) {
                $actor = $adj->evaluator
                    ? ['id' => $adj->evaluator->id, 'name' => $adj->evaluator->name, 'role' => $adj->evaluator->role]
                    : null;
                return [
                    'id'                  => $adj->id,
                    'criterion_id'        => $adj->rubric_criterion_id ?? $adj->submission_criterion_score_id,
                    'criterion_code'      => $adj->criterion_code,
                    'criterion_name'      => $adj->criterion_name,
                    'previous_score'      => $adj->previous_score,
                    'old_score'           => $adj->previous_score,
                    'new_score'           => $adj->new_score,
                    'max_points'          => $adj->max_points,
                    'justification'       => $adj->justification,
                    'remark'              => $adj->justification,
                    'supporting_evidence' => $adj->supporting_evidence,
                    'evaluator'           => $actor,
                    'actor'               => $actor,
                    'timestamp'           => $adj->created_at?->toISOString(),
                    'created_at'          => $adj->created_at,
                ];
            });

        // Include any legacy AuditLog score changes not already backed by ScoreAdjustmentHistory
        $legacyLogs = AuditLog::with('user:id,name,role')
            ->where('resource_type', 'Submission')
            ->where('resource_id', $submission->id)
            ->whereIn('action', ['proctor_validation', 'proctor_review_update', 'confirm_score'])
            ->whereNull('criterion_id')
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->filter(function (AuditLog $log) {
                $old = $log->old_values['final_score'] ?? null;
                $new = $log->new_values['final_score'] ?? null;
                return $new !== null && ($old === null || round((float) $old, 2) !== round((float) $new, 2));
            })
            ->map(function (AuditLog $log) {
                $actor = $log->user
                    ? ['id' => $log->user->id, 'name' => $log->user->name, 'role' => $log->user->role]
                    : null;
                return [
                    'id'                  => $log->id,
                    'criterion_id'        => $log->criterion_id,
                    'criterion_code'      => null,
                    'criterion_name'      => null,
                    'previous_score'      => $log->old_values['final_score'] ?? null,
                    'old_score'           => $log->old_values['final_score'] ?? null,
                    'new_score'           => $log->new_values['final_score'],
                    'max_points'          => $log->new_values['max_points'] ?? null,
                    'justification'       => $log->remark,
                    'remark'              => $log->remark,
                    'supporting_evidence' => $log->supporting_evidence,
                    'evaluator'           => $actor,
                    'actor'               => $actor,
                    'timestamp'           => $log->created_at?->toISOString(),
                    'created_at'          => $log->created_at,
                ];
            });

        $entries = $adjustments->concat($legacyLogs)->values();
        $data = $entries->forPage($page, $perPage)->values();

        return response()->json([
            'data'         => $data,
            'current_page' => $page,
            'per_page'     => $perPage,
            'total'        => $entries->count(),
            'last_page'    => max(1, (int) ceil($entries->count() / $perPage)),
        ]);
    }

    public function allScoreAdjustments(Request $request)
    {
        $user = auth('api')->user();
        abort_unless(
            $user && (ProctorAccess::isProctor($user) || ProctorAccess::isOversightRole($user) || ProctorAccess::isAdministrator($user)),
            403
        );

        $allowedSubmissions = ProctorAccess::submissionsFor($user);

        if ($request->filled('school_year_id')) {
            $allowedSubmissions->whereHas('exam', function ($q) use ($request) {
                $q->where('revalida_cycle_id', $request->school_year_id);
            });
        }

        $submissionIds = $allowedSubmissions->pluck('id');

        $page = max(1, (int) $request->query('page', 1));
        $perPage = max(1, min(100, (int) $request->query('per_page', 20)));

        $query = ScoreAdjustmentHistory::with([
            'evaluator:id,name,role,email',
            'submission.student:id,name,student_id,email',
            'submission.exam.revalidaCycle:id,school_year_label,status,description'
        ])
            ->whereIn('submission_id', $submissionIds)
            ->latest('created_at')
            ->latest('id');

        $paginator = $query->paginate($perPage, ['*'], 'page', $page);

        $data = collect($paginator->items())->map(function (ScoreAdjustmentHistory $adj) {
            $actor = $adj->evaluator
                ? [
                    'id'    => $adj->evaluator->id,
                    'name'  => $adj->evaluator->name,
                    'role'  => $adj->evaluator->role,
                    'email' => $adj->evaluator->email,
                ]
                : null;

            $student = $adj->submission?->student
                ? [
                    'id'         => $adj->submission->student->id,
                    'name'       => $adj->submission->student->name,
                    'student_id' => $adj->submission->student->student_id,
                    'email'      => $adj->submission->student->email,
                ]
                : null;

            $exam = $adj->submission?->exam
                ? [
                    'id'             => $adj->submission->exam->id,
                    'title'          => $adj->submission->exam->title,
                    'revalida_cycle' => $adj->submission->exam->revalidaCycle?->school_year_label,
                ]
                : null;

            return [
                'id'                  => $adj->id,
                'submission_id'       => $adj->submission_id,
                'skill_area'          => $adj->submission?->skill_area,
                'student'             => $student,
                'exam'                => $exam,
                'criterion_id'        => $adj->rubric_criterion_id ?? $adj->submission_criterion_score_id,
                'criterion_code'      => $adj->criterion_code,
                'criterion_name'      => $adj->criterion_name,
                'previous_score'      => $adj->previous_score,
                'old_score'           => $adj->previous_score,
                'new_score'           => $adj->new_score,
                'max_points'          => $adj->max_points,
                'justification'       => $adj->justification,
                'remark'              => $adj->justification,
                'supporting_evidence' => $adj->supporting_evidence,
                'evaluator'           => $actor,
                'actor'               => $actor,
                'timestamp'           => $adj->created_at?->toISOString(),
                'created_at'          => $adj->created_at,
            ];
        });

        return response()->json([
            'data'         => $data,
            'current_page' => $paginator->currentPage(),
            'per_page'     => $paginator->perPage(),
            'total'        => $paginator->total(),
            'last_page'    => $paginator->lastPage(),
        ]);
    }

    public function submitReview(Request $request, $id, CriterionScoringService $criterionScoring)
    {
        $user = auth('api')->user();
        $submission = Submission::with('exam', 'finalScore')->findOrFail($id);

        abort_unless(
            ProctorAccess::canValidateSubmissionScores($user, $submission),
            403,
            'Only assigned Proctor Evaluators or institutionally authorized Deans/Program Chairs with validation authority can confirm academic scores.'
        );

        $request->validate([
            'remark'              => 'nullable|string|max:2000',
            'justification'       => 'nullable|string|max:2000',
            'supporting_evidence' => 'nullable',
            'criteria_scores'     => 'nullable|array',
            'criterion_scores'    => 'nullable|array',
        ]);

        if (!$request->has('criteria_scores') && !$request->has('criterion_scores')) {
            $score = $request->input('proctor_score', $request->input('faculty_score'));
            abort_if(
                is_null($score) || !is_numeric($score) || $score < 0 || $score > 100,
                422,
                'A valid proctor score or itemized criteria_scores payload is required.'
            );
        }

        if ($this->payloadModifiesExistingScores($submission, $request) && !ProctorAccess::canModifySubmissionScores($user, $submission)) {
            abort(403, 'Modifying criterion-level or total scores requires explicit score modification authority.');
        }

        $finalScore = $criterionScoring->adjudicateSubmission(
            $submission,
            $request,
            (int) $user->id,
            'proctor_validation',
            false,
            true
        );

        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::debug('Broadcast skipped in submitReview: ' . $e->getMessage());
        }

        return response()->json([
            'message'          => 'Proctor score confirmed. The result has not been released.',
            'final_score'      => $finalScore,
            'itemized_scoring' => ItemizedScores::formatForSubmission($submission->fresh()),
        ]);
    }

    public function updateReview(Request $request, $id, CriterionScoringService $criterionScoring)
    {
        $user = auth('api')->user();
        $submission = Submission::with('exam', 'finalScore')->findOrFail($id);

        abort_unless(
            ProctorAccess::canModifySubmissionScores($user, $submission),
            403,
            'Only assigned Proctor Evaluators or institutionally authorized Deans/Program Chairs with score modification authority can override academic scores.'
        );

        $request->validate([
            'remark'              => 'nullable|string|max:2000',
            'justification'       => 'nullable|string|max:2000',
            'supporting_evidence' => 'nullable',
            'criteria_scores'     => 'nullable|array',
            'criterion_scores'    => 'nullable|array',
        ]);

        $score = $request->input('proctor_score', $request->input('faculty_score'));
        abort_if(
            !$request->has('criteria_scores') && !$request->has('criterion_scores') && !is_null($score) && (!is_numeric($score) || $score < 0 || $score > 100),
            422,
            'A valid proctor score between 0 and 100 is required.'
        );

        $allowValidation = ProctorAccess::canValidateSubmissionScores($user, $submission);

        $finalScore = $criterionScoring->adjudicateSubmission(
            $submission,
            $request,
            (int) $user->id,
            'proctor_review_update',
            true,
            $allowValidation
        );

        return response()->json($finalScore);
    }

    private function payloadModifiesExistingScores(Submission $submission, Request $request): bool
    {
        $existingCriteria = ItemizedScores::ensureForSubmission($submission);
        $suppliedCriteria = $request->input('criteria_scores', $request->input('criterion_scores'));

        if (is_array($suppliedCriteria) && !empty($suppliedCriteria)) {
            foreach ($suppliedCriteria as $entry) {
                $cId = $entry['criterion_id'] ?? $entry['rubric_criterion_id'] ?? $entry['id'] ?? null;
                $cCode = $entry['criterion_code'] ?? null;
                $row = $existingCriteria->first(function ($r) use ($cId, $cCode) {
                    if ($cId !== null && ((int) $r->rubric_criterion_id === (int) $cId || (int) $r->id === (int) $cId)) {
                        return true;
                    }
                    return $cCode !== null && (string) $r->criterion_code === (string) $cCode;
                });
                $newPts = $entry['awarded_points'] ?? $entry['score'] ?? $entry['points'] ?? null;
                if (!$row || $row->awarded_points === null || round((float) $row->awarded_points, 2) !== round((float) $newPts, 2)) {
                    return true;
                }
            }
            return false;
        }

        $suppliedTotal = $request->input('proctor_score', $request->input('faculty_score'));
        if ($suppliedTotal !== null) {
            $baseline = $submission->finalScore?->final_score ?? $submission->finalScore?->ai_score;
            return $baseline === null || round((float) $baseline, 2) !== round((float) $suppliedTotal, 2);
        }

        return false;
    }
}
