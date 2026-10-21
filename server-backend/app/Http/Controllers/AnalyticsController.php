<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\RoomAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Support\ProctorAccess;
use App\Services\OfficialResultService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    public function __construct(private readonly OfficialResultService $officialResults)
    {
    }

    /**
     * Enhanced Exam Overview with Competency Tiers & AI Divergence Calibration.
     */
    public function examOverview($id)
    {
        $exam = Exam::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $allSubmissions = ProctorAccess::submissionsFor(auth('api')->user())->where('exam_id', $id)->with('finalScore', 'aiAssessment')->get();
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, auth('api')->user());
        $submissions = $allSubmissions->whereIn('id', $officialIds);

        $total = $allSubmissions->count();
        $graded = $allSubmissions->where('status', 'graded')->count();
        $normalized = fn ($s) => $s->finalScore?->final_score === null ? null : round(
            ((float) $s->finalScore->final_score / ((float) ($s->finalScore->max_points ?? 0) > 0 ? (float) $s->finalScore->max_points : 100.0)) * 100.0,
            2
        );
        $scores = $submissions->map($normalized)->filter(fn($sc) => $sc !== null);

        $avgScore = $scores->count() > 0 ? $scores->avg() : null;

        // AI Calibration Divergence (mean absolute delta between AI & Faculty score)
        $deltas = [];
        foreach ($submissions as $sub) {
            if ($sub->finalScore?->faculty_score !== null && $sub->aiAssessment?->score !== null) {
                $deltas[] = abs($sub->aiAssessment->score - $sub->finalScore->faculty_score);
            }
        }
        $avgDivergence = count($deltas) > 0 ? round(array_sum($deltas) / count($deltas), 1) : null;

        // Skill Breakdown to find lowest skill
        $skills = $exam->skills()->where('enabled', true)->pluck('skill_type')->all();
        if (empty($skills)) {
            $skills = $submissions->pluck('skill_area')->unique()->all();
        }
        if (empty($skills)) {
            $skills = ['word', 'spreadsheet', 'programming', 'database'];
        }

        $skillAvgs = [];
        foreach ($skills as $sk) {
            $subList = $submissions->where('skill_area', $sk);
            $skScores = $subList->map($normalized)->filter(fn($sc) => $sc !== null);
            $skillAvgs[$sk] = $skScores->count() > 0 ? round($skScores->avg(), 1) : null;
        }
        $availableSkillAvgs = array_filter($skillAvgs, fn ($score) => $score !== null);
        asort($availableSkillAvgs);
        $lowestSkillKey = array_key_first($availableSkillAvgs);

        return response()->json([
            'exam'              => $exam,
            'total'             => $total,
            'graded'            => $graded,
            'pending'           => $total - $graded,
            'avg_score'         => $avgScore !== null ? round($avgScore, 1) : null,
            'exemplary_count'   => null,
            'competent_count'   => null,
            'retake_count'      => null,
            'pass_rate_pct'     => null,
            'academic_policy_status' => 'unconfigured',
            'avg_ai_divergence' => $avgDivergence,
            'lowest_skill'      => [
                'skill'     => $lowestSkillKey,
                'avg_score' => $lowestSkillKey !== null ? $skillAvgs[$lowestSkillKey] : null,
            ],
        ]);
    }

    public function examRanking($id)
    {
        $exam = Exam::with('revalidaCycle')->findOrFail($id);
        $viewer = auth('api')->user();
        ProctorAccess::requireExam($viewer, $exam);

        $ranking = [];
        $cycle = $exam->revalidaCycle;
        if ($cycle) {
            $studentIds = RoomAssignment::query()
                ->where('exam_id', $exam->id)
                ->whereNotNull('student_user_id')
                ->whereNotNull('room_id')
                ->when($viewer->role === 'proctor', fn ($query) => $query->where('proctor_user_id', $viewer->id))
                ->distinct()
                ->pluck('student_user_id');

            $students = User::query()->whereIn('id', $studentIds)->where('role', 'student')->get();
            foreach ($students as $student) {
                $result = $this->officialResults->evaluate($student, $cycle, $exam);
                if (!$result['is_released']) {
                    continue;
                }

                // Rank on normalized percentages so rubrics with different maximums compare fairly.
                $scores = $result['competencies']->pluck('percentage');
                if ($scores->isEmpty() || $scores->containsStrict(null)) {
                    continue;
                }

                $ranking[] = [
                    'student_id' => $student->id,
                    'student_name' => $student->name,
                    'overall_average' => round((float) $scores->avg(), 2),
                    'competency_count' => $scores->count(),
                ];
            }
        }

        usort($ranking, fn (array $a, array $b) =>
            ($b['overall_average'] <=> $a['overall_average']) ?: ($a['student_id'] <=> $b['student_id'])
        );

        $previousAverage = null;
        foreach ($ranking as $index => &$row) {
            $row['rank'] = $previousAverage !== null && $row['overall_average'] === $previousAverage
                ? $ranking[$index - 1]['rank']
                : $index + 1;
            $previousAverage = $row['overall_average'];
        }
        unset($row);

        return response()->json([
            'exam_id' => $exam->id,
            'eligible_count' => count($ranking),
            'ranking' => $ranking,
        ]);
    }

    public function bySkill($id)
    {
        $exam = Exam::with('revalidaCycle')->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, auth('api')->user());
        $skills = ['word', 'spreadsheet', 'programming', 'database'];
        $result = [];

        foreach ($skills as $skill) {
            $subs = ProctorAccess::submissionsFor(auth('api')->user())
                ->where('exam_id', $id)
                ->whereIn('id', $officialIds)
                ->where('skill_area', $skill)
                ->with('finalScore')
                ->get();
            $scores = $subs->map(fn($s) => $s->finalScore?->final_score)->filter(fn($s) => $s !== null);
            $result[$skill] = [
                'count'     => $subs->count(),
                'avg_score' => $scores->count() > 0 ? round($scores->avg(), 1) : null,
            ];
        }

        return response()->json($result);
    }

    public function bySection($id)
    {
        $exam = Exam::with('revalidaCycle')->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, auth('api')->user());
        $submissions = ProctorAccess::submissionsFor(auth('api')->user())
            ->where('exam_id', $id)
            ->whereIn('id', $officialIds)
            ->with('student', 'finalScore')
            ->get();
        $assignments = RoomAssignment::where('exam_id', $id)->whereNotNull('room_id')->get()->keyBy('student_user_id');

        $bySec = [];
        foreach ($submissions as $s) {
            $studentName = $s->student?->name ?? 'Student';
            $sec = $assignments->get($s->student_id)?->section ?? 'Unassigned';
            if (!isset($bySec[$sec])) {
                $bySec[$sec] = [];
            }
            if ($s->finalScore?->final_score !== null) {
                $bySec[$sec][] = $s->finalScore->final_score;
            }
        }

        $result = [];
        if (!empty($bySec)) {
            foreach ($bySec as $sec => $scores) {
                $result[$sec] = [
                    'count'     => count($scores),
                    'avg_score' => count($scores) > 0 ? round(array_sum($scores) / count($scores), 1) : null,
                ];
            }
        }

        return response()->json($result);
    }

    public function studentHistory($id)
    {
        $submissions = ProctorAccess::submissionsFor(auth('api')->user())->where('student_id', $id)->with('exam', 'finalScore')->latest()->get();
        $user = auth('api')->user();
        $isAssigned = $user?->role === 'proctor' && RoomAssignment::where('proctor_user_id', $user->id)
            ->where('student_user_id', $id)->exists();
        if ($submissions->isEmpty() && $user?->role !== 'admin' && !$isAssigned) {
            abort(403, 'This student is outside your assigned roster.');
        }
        return response()->json($submissions);
    }

    public function export(Request $request)
    {
        $submissions = ProctorAccess::submissionsFor(auth('api')->user())->with('student', 'exam.revalidaCycle', 'finalScore')->get();
        if ($request->filled('exam_id')) {
            $request->validate(['exam_id' => 'integer|exists:exams,id']);
            $exam = Exam::findOrFail($request->integer('exam_id'));
            ProctorAccess::requireExam(auth('api')->user(), $exam);
            $submissions = $submissions->where('exam_id', $exam->id);
        }
        $officialIdsByExam = [];
        $submissions = $submissions->filter(function (Submission $submission) use (&$officialIdsByExam) {
            $exam = $submission->exam;
            if (!$exam?->revalidaCycle) {
                return false;
            }

            $officialIdsByExam[$exam->id] ??= $this->officialResults
                ->officiallyReleasedSubmissionIdsForExam($exam, auth('api')->user());

            return $officialIdsByExam[$exam->id]->contains($submission->id);
        });
        $csv = "ID,Student Name,Student ID,Exam Code,Skill Area,Status,Deterministic Score,AI Score,Faculty Score,Final Official Score\n";
        foreach ($submissions as $s) {
            $csv .= implode(',', [
                $s->id,
                '"' . str_replace('"', '""', $s->student?->name ?? 'Student') . '"',
                $s->student?->student_id ?? '',
                $s->exam?->code ?? '',
                strtoupper($s->skill_area),
                $s->status,
                $s->finalScore?->rubric_score ?? '',
                $s->finalScore?->ai_score ?? '',
                $s->finalScore?->faculty_score ?? '',
                $s->finalScore?->final_score ?? '',
            ]) . "\n";
        }
        return response($csv, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => 'attachment; filename="saras_revalida_master_export_' . date('Ymd') . '.csv"',
        ]);
    }

    /**
     * Export Official SMCC CCIS Revalida Examination Master Roster as PDF.
     */
    public function exportRosterPdf($id)
    {
        $exam = Exam::with('revalidaCycle')->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, auth('api')->user());
        $submissions = ProctorAccess::submissionsFor(auth('api')->user())
            ->where('exam_id', $id)
            ->whereIn('id', $officialIds)
            ->with('student', 'finalScore')
            ->get();
        $assignmentQuery = RoomAssignment::with('studentUser')->where('exam_id', $id)->whereNotNull('room_id');
        if (auth('api')->user()?->role === 'proctor') {
            $assignmentQuery->where('proctor_user_id', auth('api')->id());
        }
        $assignments = $assignmentQuery->get();

        $activeSkills = $exam->skills()->where('enabled', true)->get();
        if ($activeSkills->isEmpty()) {
            $activeSkills = collect([
                (object)['skill_type' => 'word', 'task_description' => 'Word Processing'],
                (object)['skill_type' => 'spreadsheet', 'task_description' => 'Spreadsheets'],
                (object)['skill_type' => 'programming', 'task_description' => 'Programming'],
                (object)['skill_type' => 'database', 'task_description' => 'Databases'],
            ]);
        }

        // Start with the assigned roster so students without submissions remain visible.
        $rosterGrouped = [];
        foreach ($assignments as $assignment) {
            $rosterKey = $assignment->student_user_id ?? 'assignment-' . $assignment->id;
            $row = [
                'student_id'   => $assignment->student_id,
                'name'         => $assignment->studentUser?->name ?? $assignment->student_name,
                'section'      => $assignment->section ?? 'Unassigned',
                'scores'       => [],
                'scores_array' => [],
            ];
            foreach ($activeSkills as $sk) {
                $row['scores'][$sk->skill_type] = null;
                $row[$sk->skill_type] = null;
            }
            $rosterGrouped[$rosterKey] = $row;
        }

        // Add real submission scores to the scoped assigned roster.
        foreach ($submissions as $sub) {
            $student = $sub->student;
            $sId = $student?->id ?? $sub->student_id;
            if (!isset($rosterGrouped[$sId])) {
                $row = [
                    'student_id'   => '',
                    'name'         => $student?->name ?? "Student #{$sId}",
                    'section'      => 'Unassigned',
                    'scores'       => [],
                    'scores_array' => [],
                ];
                foreach ($activeSkills as $sk) {
                    $row['scores'][$sk->skill_type] = null;
                    $row[$sk->skill_type] = null;
                }
                $rosterGrouped[$sId] = $row;
            }

            $score = $sub->finalScore?->final_score;
            if ($score !== null) {
                $rosterGrouped[$sId]['scores'][$sub->skill_area] = $score;
                $rosterGrouped[$sId][$sub->skill_area] = $score;
                $rosterGrouped[$sId]['scores_array'][] = $score;
            }
        }

        foreach ($rosterGrouped as $sId => &$data) {
            $data['composite_score'] = null;
            unset($data['scores_array']);
        }
        unset($data);

        $roster = array_values($rosterGrouped);
        $stats = [
            'total_students' => count($roster),
            'pass_rate'      => null,
            'mean_score'     => null,
            'highest_score'  => null,
            'lowest_score'   => null,
            'academic_policy_status' => 'unconfigured',
        ];

        AuditLog::create([
            'user_id'       => auth('api')->id() ?? 1,
            'action'        => 'export_exam_roster_pdf',
            'resource_type' => 'Exam',
            'resource_id'   => $exam->id,
        ]);

        $data = [
            'exam'   => $exam,
            'skills' => $activeSkills,
            'roster' => $roster,
            'stats'  => $stats,
        ];

        try {
            $pdf = Pdf::loadView('pdf.exam_roster', $data);
            $pdf->setPaper('A4', 'landscape');
            $fileName = "SMCC_CCIS_Revalida_Master_Roster_{$exam->code}.pdf";

            if (request()->boolean('preview') || request()->boolean('stream') || request()->boolean('inline')) {
                return $pdf->stream($fileName);
            }

            return $pdf->download($fileName);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('PDF Master Roster Export Error: ' . $e->getMessage(), [
                'exam_id' => $exam->id,
                'trace'   => $e->getTraceAsString(),
            ]);

            return response()->json([
                'error'   => 'Failed to generate Master Roster PDF document: ' . $e->getMessage(),
                'details' => config('app.debug') ? $e->getTraceAsString() : null,
            ], 500);
        }
    }
}
