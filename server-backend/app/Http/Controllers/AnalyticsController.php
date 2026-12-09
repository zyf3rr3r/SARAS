<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\Exam;
use App\Models\RoomAssignment;
use App\Models\Submission;
use App\Models\User;
use App\Support\ProctorAccess;
use App\Services\OfficialResultService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class AnalyticsController extends Controller
{
    public function __construct(private readonly OfficialResultService $officialResults)
    {
    }

    private function computeMedian(Collection $values): ?float
    {
        $sorted = $values->filter(fn ($v) => $v !== null && is_numeric($v))->map(fn ($v) => (float) $v)->sort()->values();
        $count = $sorted->count();
        if ($count === 0) {
            return null;
        }
        $mid = intdiv($count, 2);
        if ($count % 2 === 1) {
            return round($sorted[$mid], 1);
        }

        return round(($sorted[$mid - 1] + $sorted[$mid]) / 2.0, 1);
    }

    /**
     * Enhanced Exam Overview with Completion, Processing Status, Median, Error Counts & AI Divergence.
     */
    public function examOverview($id)
    {
        $viewer = auth('api')->user();
        $exam = Exam::with(['department', 'program', 'course', 'revalidaCycle'])->findOrFail($id);
        ProctorAccess::requireExam($viewer, $exam);
        $allSubmissions = ProctorAccess::submissionsFor($viewer)->where('exam_id', $id)->with('finalScore', 'aiAssessment')->get();
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, $viewer);
        $submissions = $allSubmissions->whereIn('id', $officialIds);

        $total = $allSubmissions->count();
        $graded = $allSubmissions->where('status', 'graded')->count();
        $normalized = fn ($s) => $s->finalScore?->final_score === null ? null : round(
            ((float) $s->finalScore->final_score / ((float) ($s->finalScore->max_points ?? 0) > 0 ? (float) $s->finalScore->max_points : 100.0)) * 100.0,
            2
        );
        $scores = $submissions->map($normalized)->filter(fn($sc) => $sc !== null);

        $avgScore = $scores->count() > 0 ? $scores->avg() : null;
        $medianScore = $this->computeMedian($scores);

        // Submission completion metrics
        $assignedQuery = RoomAssignment::where('exam_id', $exam->id)
            ->whereNotNull('student_user_id')
            ->whereNotNull('room_id');
        if (ProctorAccess::isProctor($viewer)) {
            $assignedQuery->where('proctor_user_id', $viewer->id);
        }
        $assignedStudents = $assignedQuery->distinct('student_user_id')->count('student_user_id');
        $submittedStudents = $allSubmissions->pluck('student_id')->filter()->unique()->count();
        $completedStudents = $submissions->pluck('student_id')->filter()->unique()->count();

        $completion = [
            'assigned_students'   => $assignedStudents,
            'submitted_students'  => $submittedStudents,
            'completed_students'  => $completedStudents,
            'submission_rate_pct' => $assignedStudents > 0 ? round(($submittedStudents / $assignedStudents) * 100.0, 1) : 0.0,
            'completion_rate_pct' => $assignedStudents > 0 ? round(($completedStudents / $assignedStudents) * 100.0, 1) : 0.0,
        ];

        // Processing status breakdown
        $statusBreakdown = [
            'submitted'      => $allSubmissions->where('status', 'submitted')->count(),
            'queued'         => $allSubmissions->where('status', 'queued')->count(),
            'checking'       => $allSubmissions->where('status', 'checking')->count(),
            'checked'        => $allSubmissions->where('status', 'checked')->count(),
            'ai_grading'     => $allSubmissions->where('status', 'ai_grading')->count(),
            'provisional'    => $allSubmissions->where('status', 'provisional')->count(),
            'flagged'        => $allSubmissions->where('status', 'flagged')->count(),
            'grading_failed' => $allSubmissions->where('status', 'grading_failed')->count(),
            'graded'         => $graded,
            'released'       => $submissions->count(),
        ];

        // Error counts
        $allSubIds = $allSubmissions->pluck('id');
        $gradingFailedCount = $statusBreakdown['grading_failed'];
        $checkErrorsCount = $allSubIds->isNotEmpty()
            ? DeterministicCheck::whereIn('submission_id', $allSubIds)
                ->where(function ($q) {
                    $q->where('evaluation_status', 'ERROR')
                      ->orWhere('criterion_code', 'RUBRIC-MISSING');
                })
                ->count()
            : 0;
        $unresolvedSubmissionsCount = $allSubmissions
            ->filter(fn ($s) => (float) ($s->finalScore?->unresolved_points ?? 0.0) > 0.0)
            ->count();

        $errorCounts = [
            'grading_failed_submissions'      => $gradingFailedCount,
            'check_errors'                    => $checkErrorsCount,
            'unresolved_criteria_submissions' => $unresolvedSubmissionsCount,
            'total_errors'                    => $gradingFailedCount + $checkErrorsCount + $unresolvedSubmissionsCount,
        ];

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
            'exam'                        => $exam,
            'total'                       => $total,
            'graded'                      => $graded,
            'pending'                     => $total - $graded,
            'avg_score'                   => $avgScore !== null ? round($avgScore, 1) : null,
            'median_score'                => $medianScore,
            'completion'                  => $completion,
            'processing_status_breakdown' => $statusBreakdown,
            'error_counts'                => $errorCounts,
            'exemplary_count'             => null,
            'competent_count'             => null,
            'retake_count'                => null,
            'pass_rate_pct'               => null,
            'academic_policy_status'      => 'unconfigured',
            'avg_ai_divergence'           => $avgDivergence,
            'lowest_skill'                => [
                'skill'     => $lowestSkillKey,
                'avg_score' => $lowestSkillKey !== null ? $skillAvgs[$lowestSkillKey] : null,
            ],
        ]);
    }

    public function examRanking(Request $request, $id)
    {
        $exam = Exam::with('revalidaCycle')->findOrFail($id);
        $viewer = auth('api')->user();
        ProctorAccess::requireExam($viewer, $exam);

        $scopeMode = strtolower((string) $request->query('scope', 'roster'));
        $isCohortView = $scopeMode === 'cohort';

        $ranking = [];
        $cycle = $exam->revalidaCycle;
        if ($cycle) {
            $proctorAssignedStudentIds = ProctorAccess::isProctor($viewer)
                ? RoomAssignment::query()
                    ->where('exam_id', $exam->id)
                    ->where('proctor_user_id', $viewer->id)
                    ->whereNotNull('student_user_id')
                    ->whereNotNull('room_id')
                    ->pluck('student_user_id')
                    ->map(fn ($sid) => (int) $sid)
                    ->all()
                : [];

            $studentIds = RoomAssignment::query()
                ->where('exam_id', $exam->id)
                ->whereNotNull('student_user_id')
                ->whereNotNull('room_id')
                ->when(
                    ProctorAccess::isProctor($viewer) && !$isCohortView,
                    fn ($query) => $query->where('proctor_user_id', $viewer->id)
                )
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

                $shouldMask = false;
                if (ProctorAccess::isProctor($viewer) && $isCohortView) {
                    $shouldMask = !in_array((int) $student->id, $proctorAssignedStudentIds, true);
                } elseif ($viewer?->role === 'student') {
                    $shouldMask = (int) $student->id !== (int) $viewer->id;
                }

                $maskedLabel = $student->student_id
                    ? 'Examinee (' . substr((string) $student->student_id, 0, 2) . '***' . substr((string) $student->student_id, -2) . ')'
                    : sprintf('Examinee #%04d', $student->id);

                $ranking[] = [
                    'student_id'       => $shouldMask ? null : $student->id,
                    'raw_student_id'   => $student->id,
                    'student_name'     => $shouldMask ? $maskedLabel : $student->name,
                    'is_masked'        => $shouldMask,
                    'overall_average'  => round((float) $scores->avg(), 2),
                    'competency_count' => $scores->count(),
                ];
            }
        }

        usort($ranking, fn (array $a, array $b) =>
            ($b['overall_average'] <=> $a['overall_average']) ?: ($a['raw_student_id'] <=> $b['raw_student_id'])
        );

        // Count occurrences of each average to identify ties
        $avgCounts = [];
        foreach ($ranking as $row) {
            $key = number_format((float) $row['overall_average'], 2, '.', '');
            $avgCounts[$key] = ($avgCounts[$key] ?? 0) + 1;
        }

        $previousAverage = null;
        foreach ($ranking as $index => &$row) {
            $row['rank'] = $previousAverage !== null && $row['overall_average'] === $previousAverage
                ? $ranking[$index - 1]['rank']
                : $index + 1;
            $key = number_format((float) $row['overall_average'], 2, '.', '');
            $row['is_tied'] = ($avgCounts[$key] ?? 0) > 1;
            $previousAverage = $row['overall_average'];
            unset($row['raw_student_id']);
        }
        unset($row);

        return response()->json([
            'exam_id'         => $exam->id,
            'tie_rule'        => 'standard_competition',
            'visibility_mode' => ProctorAccess::isProctor($viewer)
                ? ($isCohortView ? 'cohort_privacy_masked' : 'assigned_roster')
                : 'full_oversight',
            'eligible_count'  => count($ranking),
            'ranking'         => $ranking,
        ]);
    }

    public function bySkill($id)
    {
        $viewer = auth('api')->user();
        $exam = Exam::with('revalidaCycle')->findOrFail($id);
        ProctorAccess::requireExam($viewer, $exam);
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, $viewer);
        $allExamSubs = ProctorAccess::submissionsFor($viewer)->where('exam_id', $id)->with('finalScore')->get();
        $skills = ['word', 'spreadsheet', 'programming', 'database', 'web_development'];
        $result = [];

        foreach ($skills as $skill) {
            $subs = $allExamSubs
                ->whereIn('id', $officialIds)
                ->where('skill_area', $skill)
                ->values();
            $allSkillSubs = $allExamSubs->where('skill_area', $skill)->values();
            $allSkillSubIds = $allSkillSubs->pluck('id');

            $scores = $subs->map(function ($s) {
                if ($s->finalScore?->final_score === null) {
                    return null;
                }
                $max = (float) ($s->finalScore->max_points ?? 0.0) > 0.0 ? (float) $s->finalScore->max_points : 100.0;
                return round(((float) $s->finalScore->final_score / $max) * 100.0, 2);
            })->filter(fn($s) => $s !== null)->values();

            $distribution = [
                '0_49'   => $scores->filter(fn ($v) => $v < 50.0)->count(),
                '50_74'  => $scores->filter(fn ($v) => $v >= 50.0 && $v < 75.0)->count(),
                '75_84'  => $scores->filter(fn ($v) => $v >= 75.0 && $v < 85.0)->count(),
                '85_100' => $scores->filter(fn ($v) => $v >= 85.0)->count(),
            ];

            $failedSubs = $allSkillSubs->where('status', 'grading_failed')->count();
            $checkErrors = $allSkillSubIds->isNotEmpty()
                ? DeterministicCheck::whereIn('submission_id', $allSkillSubIds)
                    ->where('evaluation_status', 'ERROR')
                    ->count()
                : 0;

            $result[$skill] = [
                'count'        => $subs->count(),
                'avg_score'    => $scores->count() > 0 ? round($scores->avg(), 1) : null,
                'median_score' => $this->computeMedian($scores),
                'error_count'  => $failedSubs + $checkErrors,
                'distribution' => $distribution,
            ];
        }

        return response()->json($result);
    }

    /**
     * Approved and officially released result trends across assessment cycles and periods.
     */
    public function approvedTrends(Request $request)
    {
        $viewer = auth('api')->user();
        $exams = ProctorAccess::examsFor($viewer)
            ->with(['revalidaCycle', 'department', 'program'])
            ->orderBy('id')
            ->get();

        $trends = [];
        foreach ($exams as $exam) {
            if (!$exam->revalidaCycle) {
                continue;
            }
            $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, $viewer);
            if ($officialIds->isEmpty()) {
                continue;
            }

            $releasedSubs = Submission::with('finalScore')
                ->whereIn('id', $officialIds)
                ->get();

            $scores = $releasedSubs->map(function (Submission $s) {
                if ($s->finalScore?->final_score === null) {
                    return null;
                }
                $max = (float) ($s->finalScore->max_points ?? 0.0) > 0.0 ? (float) $s->finalScore->max_points : 100.0;
                return round(((float) $s->finalScore->final_score / $max) * 100.0, 2);
            })->filter(fn ($v) => $v !== null)->values();

            $latestRelease = $releasedSubs
                ->map(fn (Submission $s) => $s->finalScore?->released_at)
                ->filter()
                ->max();

            $trends[] = [
                'exam_id'          => $exam->id,
                'exam_code'        => $exam->code,
                'exam_name'        => $exam->name,
                'assessment_cycle' => $exam->revalidaCycle->school_year_label,
                'department'       => $exam->department?->code,
                'program'          => $exam->program?->code,
                'period'           => $latestRelease ? $latestRelease->format('Y-m-d') : $exam->created_at?->format('Y-m-d'),
                'approved_count'   => $releasedSubs->count(),
                'Examinees_count'  => $releasedSubs->pluck('student_id')->unique()->count(),
                'examinees_count'  => $releasedSubs->pluck('student_id')->unique()->count(),
                'avg_score'        => $scores->count() > 0 ? round($scores->avg(), 1) : null,
                'median_score'     => $this->computeMedian($scores),
            ];
        }

        return response()->json([
            'trends' => $trends,
        ]);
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
        $user = auth('api')->user();
        abort_unless(
            $user && ProctorAccess::canAccessStudentRecord($user, (int) $id),
            403,
            'This student is outside your authorized academic scope.'
        );

        $submissions = ProctorAccess::submissionsFor($user)
            ->where('student_id', $id)
            ->with('exam', 'finalScore')
            ->latest()
            ->get();

        return response()->json($submissions);
    }

    public function export(Request $request)
    {
        $user = auth('api')->user();
        $submissions = ProctorAccess::submissionsFor($user)->with('student', 'exam.revalidaCycle', 'finalScore')->get();
        $exam = null;
        if ($request->filled('exam_id')) {
            $request->validate(['exam_id' => 'integer|exists:exams,id']);
            $exam = Exam::findOrFail($request->integer('exam_id'));
            ProctorAccess::requireExam($user, $exam);
            $submissions = $submissions->where('exam_id', $exam->id);
        }
        $officialIdsByExam = [];
        $submissions = $submissions->filter(function (Submission $submission) use (&$officialIdsByExam, $user) {
            $exam = $submission->exam;
            if (!$exam?->revalidaCycle) {
                return false;
            }

            $officialIdsByExam[$exam->id] ??= $this->officialResults
                ->officiallyReleasedSubmissionIdsForExam($exam, $user);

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

        AuditLog::create([
            'user_id'       => $user?->id,
            'action'        => 'export',
            'resource_type' => $exam ? 'Exam' : 'Submission',
            'resource_id'   => $exam?->id,
            'exam_id'       => $exam?->id,
            'department_id' => $exam?->department_id,
            'program_id'    => $exam?->program_id,
            'new_values'    => ['exported_rows' => $submissions->count(), 'format' => 'csv'],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response($csv, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => 'attachment; filename="saras_revalida_master_export_' . date('Ymd') . '.csv"',
        ]);
    }

    /**
     * Export Official SMCC CCIS Revalida Examination Master Roster as PDF.
     */
    public function exportRosterPdf(Request $request, $id)
    {
        $viewer = auth('api')->user();
        $exam = Exam::with(['revalidaCycle', 'department', 'program'])->findOrFail($id);
        ProctorAccess::requireExam($viewer, $exam);
        $officialIds = $this->officialResults->officiallyReleasedSubmissionIdsForExam($exam, $viewer);
        $submissions = ProctorAccess::submissionsFor($viewer)
            ->where('exam_id', $id)
            ->whereIn('id', $officialIds)
            ->with('student', 'finalScore')
            ->get();
        $assignmentQuery = RoomAssignment::with('studentUser')->where('exam_id', $id)->whereNotNull('room_id');
        if (ProctorAccess::isProctor($viewer)) {
            $assignmentQuery->where('proctor_user_id', $viewer->id);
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

        $releasedNormalizedScores = [];

        // Add real officially released submission scores to the scoped assigned roster.
        foreach ($submissions as $sub) {
            $student = $sub->student;
            $sId = $student?->id ?? $sub->student_id;
            if (!isset($rosterGrouped[$sId])) {
                $row = [
                    'student_id'   => $student?->student_id ?? '',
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
                $rosterGrouped[$sId]['scores'][$sub->skill_area] = (float) $score;
                $rosterGrouped[$sId][$sub->skill_area] = (float) $score;
                $rosterGrouped[$sId]['scores_array'][] = (float) $score;
                $maxPts = (float) ($sub->finalScore?->max_points ?? 0.0) > 0.0 ? (float) $sub->finalScore->max_points : 100.0;
                $releasedNormalizedScores[] = round(((float) $score / $maxPts) * 100.0, 2);
            }
        }

        foreach ($rosterGrouped as $sId => &$data) {
            $data['has_released_scores'] = count($data['scores_array']) > 0;
            $data['composite_score'] = null;
            unset($data['scores_array']);
        }
        unset($data);

        $roster = array_values($rosterGrouped);
        $stats = [
            'total_students'         => count($roster),
            'pass_rate'              => null,
            'mean_score'             => count($releasedNormalizedScores) > 0 ? round(array_sum($releasedNormalizedScores) / count($releasedNormalizedScores), 1) : null,
            'highest_score'          => count($releasedNormalizedScores) > 0 ? round(max($releasedNormalizedScores), 1) : null,
            'lowest_score'           => count($releasedNormalizedScores) > 0 ? round(min($releasedNormalizedScores), 1) : null,
            'academic_policy_status' => 'unconfigured',
        ];

        $data = [
            'exam'   => $exam,
            'skills' => $activeSkills,
            'roster' => $roster,
            'stats'  => $stats,
        ];

        try {
            $pdf = Pdf::loadView('pdf.exam_roster', $data);
            $pdf->setPaper('A4', 'landscape');
            $pdf->output();

            AuditLog::create([
                'user_id'       => $viewer?->id,
                'action'        => 'export_exam_roster_pdf',
                'resource_type' => 'Exam',
                'resource_id'   => $exam->id,
                'exam_id'       => $exam->id,
                'department_id' => $exam->department_id,
                'program_id'    => $exam->program_id,
                'new_values'    => ['roster_count' => count($roster)],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            $deptCode = $exam->department?->code ?? 'DEPT';
            $fileName = "SMCC_{$deptCode}_Revalida_Master_Roster_{$exam->code}.pdf";

            if ($request->boolean('preview') || $request->boolean('stream') || $request->boolean('inline')) {
                return $pdf->stream($fileName);
            }

            return $pdf->download($fileName);
        } catch (\Throwable $e) {
            AuditLog::create([
                'user_id'       => $viewer?->id,
                'action'        => 'export_exam_roster_pdf_failed',
                'resource_type' => 'Exam',
                'resource_id'   => $exam->id,
                'exam_id'       => $exam->id,
                'department_id' => $exam->department_id,
                'program_id'    => $exam->program_id,
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            \Illuminate\Support\Facades\Log::error('PDF Master Roster Export Error: ' . $e->getMessage(), [
                'exam_id' => $exam->id,
            ]);

            return response()->json([
                'error' => 'Failed to generate Master Roster PDF document.',
            ], 500);
        }
    }
}
