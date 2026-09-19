<?php
namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Models\Submission;
use App\Models\FinalScore;
use App\Models\AuditLog;
use Illuminate\Http\Request;

class FacultyController extends Controller
{
    public function reviewQueue()
    {
        $queue = Submission::with('student', 'exam', 'aiAssessment', 'finalScore')
            ->whereIn('status', ['provisional', 'flagged'])
            ->latest()
            ->get();
        return response()->json($queue);
    }

    public function dashboard()
    {
        return response()->json([
            'total_submissions'    => Submission::count(),
            'pending_review'       => Submission::whereIn('status', ['provisional', 'flagged'])->count(),
            'graded'               => Submission::where('status', 'graded')->count(),
            'processing'           => Submission::whereIn('status', ['submitted', 'processing', 'checks_done', 'ai_done'])->count(),
        ]);
    }

    public function getReview($id)
    {
        $submission = Submission::with('student', 'exam', 'files', 'deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        return response()->json($submission);
    }

    public function submitReview(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $finalScore = FinalScore::where('submission_id', $id)->firstOrFail();

        $finalScore->update([
            'faculty_score'    => $request->faculty_score,
            'final_score'      => $request->faculty_score,
            'faculty_feedback' => $request->feedback,
            'reviewed_by'      => auth('api')->id(),
            'status'           => 'confirmed',
            'confirmed_at'     => now(),
        ]);

        $submission->update(['status' => 'graded']);
        event(new GradingStatusUpdated($submission));

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'faculty_review',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
        ]);

        return response()->json(['message' => 'Review submitted', 'final_score' => $finalScore]);
    }

    public function updateReview(Request $request, $id)
    {
        $finalScore = FinalScore::where('submission_id', $id)->firstOrFail();
        $finalScore->update($request->only(['faculty_score', 'faculty_feedback']));
        if ($request->has('faculty_score')) {
            $finalScore->update(['final_score' => $request->faculty_score, 'status' => 'overridden']);
        }
        return response()->json($finalScore);
    }
}
