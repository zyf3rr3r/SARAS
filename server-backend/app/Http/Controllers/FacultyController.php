<?php
namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Models\Submission;
use App\Models\FinalScore;
use App\Models\AuditLog;
use App\Support\ProctorAccess;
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

    public function submitReview(Request $request, $id)
    {
        abort_unless(auth('api')->user()?->role === 'proctor', 403, 'Only Proctor Evaluators can confirm academic scores.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        $score = $request->input('proctor_score', $request->input('faculty_score'));
        $feedback = $request->input('proctor_feedback', $request->input('feedback', $request->input('faculty_feedback')));
        abort_if(is_null($score) || !is_numeric($score) || $score < 0 || $score > 100, 422, 'A valid proctor score between 0 and 100 is required.');

        $finalScore = DB::transaction(function () use ($request, $submission, $id, $score, $feedback) {
            $finalScore = FinalScore::where('submission_id', $id)->lockForUpdate()->firstOrFail();
            $oldValues = $finalScore->only([
                'proctor_score', 'faculty_score', 'final_score', 'proctor_feedback',
                'faculty_feedback', 'reviewed_by', 'status', 'confirmed_at',
                'is_released', 'released_at', 'released_by',
            ]);

            $finalScore->update([
                'proctor_score' => $score,
                'faculty_score' => $score,
                'final_score' => $score,
                'proctor_feedback' => $feedback,
                'faculty_feedback' => $feedback,
                'reviewed_by' => auth('api')->id(),
                'status' => 'confirmed',
                'confirmed_at' => now(),
                'is_released' => false,
                'released_at' => null,
                'released_by' => null,
            ]);
            $submission->update(['status' => 'graded']);

            AuditLog::create([
                'user_id' => auth('api')->id(),
                'action' => 'proctor_validation',
                'resource_type' => 'Submission',
                'resource_id' => $submission->id,
                'old_values' => $oldValues,
                'new_values' => $finalScore->fresh()->only([
                    'proctor_score', 'faculty_score', 'final_score', 'proctor_feedback',
                    'faculty_feedback', 'reviewed_by', 'status', 'confirmed_at',
                    'is_released', 'released_at', 'released_by',
                ]),
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        });

        event(new GradingStatusUpdated($submission));

        return response()->json([
            'message' => 'Proctor score confirmed. The result has not been released.',
            'final_score' => $finalScore,
        ]);
    }

    public function updateReview(Request $request, $id)
    {
        abort_unless(auth('api')->user()?->role === 'proctor', 403, 'Only Proctor Evaluators can override academic scores.');

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        $score = $request->input('proctor_score', $request->input('faculty_score'));
        $feedback = $request->input('proctor_feedback', $request->input('faculty_feedback', $request->input('feedback')));

        abort_if(!is_null($score) && (!is_numeric($score) || $score < 0 || $score > 100), 422, 'A valid proctor score between 0 and 100 is required.');

        $finalScore = DB::transaction(function () use ($request, $submission, $id, $score, $feedback) {
            $finalScore = FinalScore::where('submission_id', $id)->lockForUpdate()->firstOrFail();
            $oldValues = $finalScore->only([
                'proctor_score', 'faculty_score', 'final_score', 'proctor_feedback',
                'faculty_feedback', 'reviewed_by', 'status', 'confirmed_at',
                'is_released', 'released_at', 'released_by',
            ]);

            $data = [
                'reviewed_by' => auth('api')->id(),
                'confirmed_at' => now(),
                'is_released' => false,
                'released_at' => null,
                'released_by' => null,
            ];
            if (!is_null($score)) {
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
                    'proctor_score', 'faculty_score', 'final_score', 'proctor_feedback',
                    'faculty_feedback', 'reviewed_by', 'status', 'confirmed_at',
                    'is_released', 'released_at', 'released_by',
                ]),
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        });

        return response()->json($finalScore);
    }
}
