<?php
namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Models\Submission;
use App\Models\FinalScore;
use App\Models\AuditLog;
use App\Models\RubricCriterion;
use App\Support\ProctorAccess;
use App\Support\ScoreEditRemark;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FacultyController extends Controller
{
    public function reviewQueue(Request $request)
    {
        $query = ProctorAccess::submissionsFor(auth('api')->user())
            ->with('student', 'exam', 'aiAssessment', 'finalScore')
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
        $submission = Submission::with('student', 'exam', 'files', 'deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json($submission);
    }

    public function scoreHistory(Request $request, $id)
    {
        abort_unless(in_array(auth('api')->user()?->role, ['proctor', 'admin'], true), 403);
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $page = max(1, (int) $request->query('page', 1));
        $perPage = 20;

        $entries = AuditLog::with('user:id,name,role')
            ->where('resource_type', 'Submission')
            ->where('resource_id', $submission->id)
            ->whereIn('action', ['proctor_validation', 'proctor_review_update', 'confirm_score'])
            ->orderBy('created_at')
            ->orderBy('id')
            ->get()
            ->filter(function (AuditLog $log) {
                $old = $log->old_values['final_score'] ?? null;
                $new = $log->new_values['final_score'] ?? null;
                return $new !== null && ($old === null || round((float) $old, 2) !== round((float) $new, 2));
            })
            ->values();

        $data = $entries->forPage($page, $perPage)->map(function (AuditLog $log) {
            return [
                'id' => $log->id,
                'old_score' => $log->old_values['final_score'] ?? null,
                'new_score' => $log->new_values['final_score'],
                'remark' => $log->remark,
                'actor' => $log->user ? ['id' => $log->user->id, 'name' => $log->user->name, 'role' => $log->user->role] : null,
                'created_at' => $log->created_at,
            ];
        })->values();

        return response()->json([
            'data' => $data,
            'current_page' => $page,
            'per_page' => $perPage,
            'total' => $entries->count(),
            'last_page' => max(1, (int) ceil($entries->count() / $perPage)),
        ]);
    }

    public function submitReview(Request $request, $id)
    {
        abort_unless(in_array(auth('api')->user()?->role, ['proctor', 'admin'], true), 403, 'Only Proctor Evaluators or Administrators can confirm academic scores.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $request->validate(['remark' => 'nullable|string|max:2000']);

        $score = $request->input('proctor_score', $request->input('faculty_score'));
        $feedback = $request->input('proctor_feedback', $request->input('feedback', $request->input('faculty_feedback')));
        abort_if(is_null($score) || !is_numeric($score) || $score < 0 || $score > 100, 422, 'A valid proctor score between 0 and 100 is required.');

        $hasMissingRubricCheck = $submission->deterministicChecks()->where('criterion_code', 'RUBRIC-MISSING')->exists();
        abort_if($hasMissingRubricCheck, 422, 'Cannot confirm evaluation: this submission was evaluated without approved rubric criteria and must be re-evaluated against a valid rubric.');

        if (!$submission->files()->exists()) {
            abort(422, 'Cannot confirm evaluation: this competency has no submitted assessment file.');
        }

        $hasRubricCriteria = RubricCriterion::whereHas('rubric', fn($q) => $q->where('exam_id', $submission->exam_id))
            ->where('skill_type', $submission->skill_area)
            ->exists();
        if (!$hasRubricCriteria) {
            abort(422, 'Cannot confirm evaluation: mandatory rubric criteria are not configured for this examination competency.');
        }

        $finalScore = DB::transaction(function () use ($request, $submission, $id, $score, $feedback) {
            $finalScore = FinalScore::where('submission_id', $id)->lockForUpdate()->firstOrFail();
            if ((float) ($finalScore->max_points ?? 0.0) > 0.0 && (float) $score > (float) $finalScore->max_points) {
                abort(422, "The score cannot exceed the rubric maximum of {$finalScore->max_points} points.");
            }
            $hasUnresolved = (float) ($finalScore->unresolved_points ?? 0.0) > 0.0;
            if ($hasUnresolved && trim((string) $request->input('remark', '')) === '') {
                abort(422, 'A remark is required when adjudicating unresolved evaluation criteria.');
            }
            $remark = ScoreEditRemark::validate($finalScore, $score, $request->input('remark'));
            $oldValues = $finalScore->only([
                'awarded_points', 'max_points', 'unresolved_points',
                'proctor_score', 'faculty_score', 'final_score', 'percentage_score',
                'proctor_feedback', 'faculty_feedback', 'reviewed_by', 'status',
                'confirmed_at', 'is_released', 'released_at', 'released_by',
            ]);

            $maxPts = (float) ($finalScore->max_points ?? 0.0);
            $awardedPts = ($maxPts > 0.0 && (float) $score <= $maxPts)
                ? (float) $score
                : $finalScore->awarded_points;
            $percentage = ($maxPts > 0.0 && $awardedPts !== null)
                ? round(((float) $awardedPts / $maxPts) * 100.0, 2)
                : (float) $score;

            $finalScore->update([
                'awarded_points'    => $awardedPts,
                'unresolved_points' => 0.0,
                'proctor_score'     => $score,
                'faculty_score'     => $score,
                'final_score'       => $score,
                'percentage_score'  => $percentage,
                'proctor_feedback'  => $feedback,
                'faculty_feedback'  => $feedback,
                'reviewed_by'       => auth('api')->id(),
                'status'            => 'confirmed',
                'confirmed_at'      => now(),
                'is_released'       => false,
                'released_at'       => null,
                'released_by'       => null,
            ]);
            $submission->update(['status' => 'graded']);

            AuditLog::create([
                'user_id' => auth('api')->id(),
                'action' => 'proctor_validation',
                'resource_type' => 'Submission',
                'resource_id' => $submission->id,
                'old_values' => $oldValues,
                'new_values' => $finalScore->fresh()->only([
                    'awarded_points', 'max_points', 'unresolved_points',
                    'proctor_score', 'faculty_score', 'final_score', 'percentage_score',
                    'proctor_feedback', 'faculty_feedback', 'reviewed_by', 'status',
                    'confirmed_at', 'is_released', 'released_at', 'released_by',
                ]),
                'remark' => $remark,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        });

        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::debug('Broadcast skipped in submitReview: ' . $e->getMessage());
        }

        return response()->json([
            'message' => 'Proctor score confirmed. The result has not been released.',
            'final_score' => $finalScore,
        ]);
    }

    public function updateReview(Request $request, $id)
    {
        abort_unless(in_array(auth('api')->user()?->role, ['proctor', 'admin'], true), 403, 'Only Proctor Evaluators or Administrators can override academic scores.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $request->validate(['remark' => 'nullable|string|max:2000']);

        $score = $request->input('proctor_score', $request->input('faculty_score'));
        $feedback = $request->input('proctor_feedback', $request->input('faculty_feedback', $request->input('feedback')));

        abort_if(!is_null($score) && (!is_numeric($score) || $score < 0 || $score > 100), 422, 'A valid proctor score between 0 and 100 is required.');

        $hasMissingRubricCheck = $submission->deterministicChecks()->where('criterion_code', 'RUBRIC-MISSING')->exists();
        abort_if($hasMissingRubricCheck, 422, 'Cannot confirm evaluation: this submission was evaluated without approved rubric criteria and must be re-evaluated against a valid rubric.');

        if ($submission->deterministicChecks()->exists() && !$submission->files()->exists()) {
            abort(422, 'Cannot confirm evaluation: this competency has no submitted assessment file.');
        }

        $hasRubricCriteria = RubricCriterion::whereHas('rubric', fn($q) => $q->where('exam_id', $submission->exam_id))
            ->where('skill_type', $submission->skill_area)
            ->exists();
        if ($submission->deterministicChecks()->exists() && !$hasRubricCriteria) {
            abort(422, 'Cannot confirm evaluation: mandatory rubric criteria are not configured for this examination competency.');
        }

        $finalScore = DB::transaction(function () use ($request, $submission, $id, $score, $feedback) {
            $finalScore = FinalScore::where('submission_id', $id)->lockForUpdate()->firstOrFail();
            $hasUnresolved = (float) ($finalScore->unresolved_points ?? 0.0) > 0.0;
            if ($hasUnresolved && trim((string) $request->input('remark', '')) === '') {
                abort(422, 'A remark is required when adjudicating unresolved evaluation criteria.');
            }
            $remark = ScoreEditRemark::validate($finalScore, $score, $request->input('remark'));
            $oldValues = $finalScore->only([
                'awarded_points', 'max_points', 'unresolved_points',
                'proctor_score', 'faculty_score', 'final_score', 'percentage_score',
                'proctor_feedback', 'faculty_feedback', 'reviewed_by', 'status',
                'confirmed_at', 'is_released', 'released_at', 'released_by',
            ]);

            $data = [
                'reviewed_by' => auth('api')->id(),
                'confirmed_at' => now(),
                'is_released' => false,
                'released_at' => null,
                'released_by' => null,
            ];
            if (!is_null($score)) {
                $maxPts = (float) ($finalScore->max_points ?? 0.0);
                if ($maxPts > 0.0 && (float) $score <= $maxPts) {
                    $data['awarded_points'] = (float) $score;
                    $data['percentage_score'] = round(((float) $score / $maxPts) * 100.0, 2);
                }
                $data['unresolved_points'] = 0.0;
                $data['proctor_score'] = $score;
                $data['faculty_score'] = $score;
                $data['final_score'] = $score;
                $data['status'] = 'overridden';
            }
            if (!is_null($feedback)) {
                $data['proctor_feedback'] = $feedback;
                $data['faculty_feedback'] = $feedback;
            }

            $finalScore->update($data);
            $submission->update(['status' => 'graded']);

            AuditLog::create([
                'user_id' => auth('api')->id(),
                'action' => 'proctor_review_update',
                'resource_type' => 'Submission',
                'resource_id' => $submission->id,
                'old_values' => $oldValues,
                'new_values' => $finalScore->fresh()->only([
                    'awarded_points', 'max_points', 'unresolved_points',
                    'proctor_score', 'faculty_score', 'final_score', 'percentage_score',
                    'proctor_feedback', 'faculty_feedback', 'reviewed_by', 'status',
                    'confirmed_at', 'is_released', 'released_at', 'released_by',
                ]),
                'remark' => $remark,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        });

        return response()->json($finalScore);
    }
}
