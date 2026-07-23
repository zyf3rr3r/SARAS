<?php
namespace App\Http\Controllers;

use App\Models\Submission;
use App\Models\FinalScore;
use App\Models\Exam;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    public function examOverview($id)
    {
        $exam = Exam::findOrFail($id);
        $submissions = Submission::where('exam_id', $id)->with('finalScore')->get();

        $total = $submissions->count();
        $graded = $submissions->where('status', 'graded')->count();
        $avgScore = $submissions->whereNotNull('finalScore.final_score')
            ->avg(fn($s) => $s->finalScore?->final_score);

        return response()->json([
            'exam'        => $exam,
            'total'       => $total,
            'graded'      => $graded,
            'pending'     => $total - $graded,
            'avg_score'   => round($avgScore ?? 0, 2),
        ]);
    }

    public function bySkill($id)
    {
        $skills = ['word', 'spreadsheet', 'programming', 'database'];
        $result = [];

        foreach ($skills as $skill) {
            $subs = Submission::where('exam_id', $id)->where('skill_area', $skill)->with('finalScore')->get();
            $result[$skill] = [
                'count'     => $subs->count(),
                'avg_score' => round($subs->avg(fn($s) => $s->finalScore?->final_score) ?? 0, 2),
            ];
        }

        return response()->json($result);
    }

    public function bySection($id)
    {
        $submissions = Submission::where('exam_id', $id)->with('student', 'finalScore')->get();
        $grouped = $submissions->groupBy(fn($s) => $s->student?->section ?? 'Unknown');

        $result = $grouped->map(fn($group) => [
            'count'     => $group->count(),
            'avg_score' => round($group->avg(fn($s) => $s->finalScore?->final_score) ?? 0, 2),
        ]);

        return response()->json($result);
    }

    public function studentHistory($id)
    {
        $submissions = Submission::where('student_id', $id)->with('exam', 'finalScore')->latest()->get();
        return response()->json($submissions);
    }

    public function export(Request $request)
    {
        $submissions = Submission::with('student', 'exam', 'finalScore')->get();
        $csv = "ID,Student,Exam,Skill,Status,Final Score\n";
        foreach ($submissions as $s) {
            $csv .= implode(',', [
                $s->id,
                $s->student?->name ?? '',
                $s->exam?->name ?? '',
                $s->skill_area,
                $s->status,
                $s->finalScore?->final_score ?? '',
            ]) . "\n";
        }
        return response($csv, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => 'attachment; filename="saras_export.csv"',
        ]);
    }
}
