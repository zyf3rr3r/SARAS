<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\RevalidaCycle;
use App\Models\RoomAssignment;
use App\Models\User;
use App\Services\OfficialResultService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ResultPdfController extends Controller
{
    public function __construct(private readonly OfficialResultService $officialResults)
    {
    }

    public function getSummary(Request $request, $studentId)
    {
        $authUser = auth('api')->user();
        abort_unless($authUser, 401, 'Unauthenticated.');

        [$student, $cycle, $exam] = $this->resolveScope($request, $studentId);
        $this->authorizeResultAccess($authUser, $student, $exam);

        $state = $this->officialResults->evaluate($student, $cycle, $exam);
        $canSeeReleasedContent = $authUser->role !== 'student' || $state['is_released'];

        $competencies = $state['competencies']->map(function (array $competency) use ($canSeeReleasedContent, $state) {
            $meta = $this->competencyMetadata($competency['key']);

            return [
                'key' => $competency['key'],
                'name' => $meta['name'],
                'desc' => $meta['desc'],
                'score' => $canSeeReleasedContent ? $competency['score'] : null,
                'max_score' => $competency['max_score'],
                'percentage' => $canSeeReleasedContent ? $competency['percentage'] : null,
                'is_verified' => $competency['is_confirmed'],
                'is_released' => $state['is_released'] && $competency['is_released'],
                'status' => $competency['status'],
                'feedback' => $canSeeReleasedContent ? $competency['feedback'] : null,
            ];
        })->values();

        return response()->json([
            'student_id' => $student->id,
            'student_name' => $student->name,
            'cycle_id' => $cycle->id,
            'exam_id' => $exam->id,
            'school_year' => $cycle->school_year_label,
            'result_status' => $state['status'],
            'is_complete' => $state['ready_for_release'],
            'is_released' => $state['is_released'],
            'overall_score' => null,
            'academic_standing' => null,
            'required_competencies' => $state['required_competencies'],
            'competencies' => $competencies,
            'blockers' => $state['blockers'],
            'can_download_pdf' => $state['is_released'],
        ]);
    }

    public function downloadPdf(Request $request, $studentId)
    {
        $authUser = auth('api')->user();
        abort_unless($authUser, 401, 'Unauthenticated.');

        [$student, $cycle, $exam] = $this->resolveScope($request, $studentId);
        $this->authorizeResultAccess($authUser, $student, $exam);

        $state = $this->officialResults->evaluate($student, $cycle, $exam);
        if (!$state['is_released']) {
            return response()->json([
                'error' => 'Official Result Unavailable',
                'message' => 'The assigned competency evaluations are not yet complete and explicitly released by an authorized Proctor Evaluator.',
                'result_status' => $state['status'],
                'blockers' => $state['blockers'],
            ], 403);
        }

        $competencies = $state['competencies']->map(function (array $competency) {
            $meta = $this->competencyMetadata($competency['key']);

            return [
                'name' => $meta['name'],
                'desc' => $meta['desc'],
                'score' => $competency['score'],
                'max_score' => $competency['max_score'],
                'percentage' => $competency['percentage'],
                'feedback' => $competency['feedback'],
            ];
        })->values()->all();

        $scoreRecords = $state['competencies']->pluck('final_score_record')->filter();
        $reviewerNames = $scoreRecords->map(fn ($score) => $score->reviewer?->name)->filter()->unique()->values();
        $validationDates = $scoreRecords->pluck('confirmed_at')->filter();
        $releaseDates = $scoreRecords->pluck('released_at')->filter();
        $roomAssignment = $state['room_assignment']?->loadMissing(['room', 'proctor']);
        $referenceNumber = sprintf('SARAS-RESULT-%d-%d-%05d', $cycle->id, $exam->id, $student->id);

        $viewData = [
            'student' => $student,
            'exam' => $exam,
            'roomAssignment' => $roomAssignment,
            'room' => $roomAssignment?->room,
            'schoolYearLabel' => $cycle->school_year_label,
            'examDate' => $exam->date ? date('F d, Y', strtotime($exam->date)) : 'Not recorded',
            'proctorName' => $reviewerNames->isNotEmpty()
                ? $reviewerNames->join(', ')
                : ($roomAssignment?->proctor?->name ?? 'Authorized Proctor Evaluator'),
            'refNumber' => $referenceNumber,
            'overallScore' => null,
            'standing' => null,
            'validationStatus' => 'OFFICIALLY RELEASED',
            'dateValidated' => $validationDates->isNotEmpty() ? $validationDates->max()->format('M d, Y') : null,
            'dateReleased' => $releaseDates->isNotEmpty() ? $releaseDates->max()->format('M d, Y') : null,
            'competencies' => $competencies,
            'requiredCompetencyCount' => count($state['required_competencies']),
            'generalFeedback' => collect($competencies)->pluck('feedback')->filter()->first(),
        ];

        try {
            $pdf = Pdf::loadView('pdf.individual_result', $viewData);
            $pdf->setPaper('A4', 'portrait');
            $pdf->output();

            AuditLog::create([
                'user_id' => $authUser->id,
                'action' => 'generate_individual_result_pdf',
                'resource_type' => 'Exam',
                'resource_id' => $exam->id,
                'new_values' => [
                    'student_id' => $student->id,
                    'cycle_id' => $cycle->id,
                    'exam_id' => $exam->id,
                    'reference_number' => $referenceNumber,
                    'delivery' => $request->boolean('preview') || $request->boolean('stream') ? 'stream' : 'download',
                ],
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            $cleanName = preg_replace('/[^A-Za-z0-9_\-]/', '_', $student->name);
            $fileName = "SMCC_Individual_Revalida_Result_{$cleanName}_{$exam->code}.pdf";

            if ($request->boolean('preview') || $request->boolean('stream')) {
                return $pdf->stream($fileName);
            }

            return $pdf->download($fileName);
        } catch (\Throwable $e) {
            AuditLog::create([
                'user_id' => $authUser->id,
                'action' => 'individual_result_pdf_failed',
                'resource_type' => 'Exam',
                'resource_id' => $exam->id,
                'new_values' => [
                    'student_id' => $student->id,
                    'cycle_id' => $cycle->id,
                    'exam_id' => $exam->id,
                    'reference_number' => $referenceNumber,
                ],
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            report($e);

            return response()->json(['error' => 'Failed to generate the Individual Revalida Result PDF.'], 500);
        }
    }

    public function releaseResults(Request $request, $studentId)
    {
        $authUser = auth('api')->user();
        abort_unless(in_array($authUser?->role, ['proctor', 'admin'], true), 403, 'Only an authorized Proctor Evaluator or Administrator can release academic results.');

        [$student, $cycle, $exam] = $this->resolveScope($request, $studentId);
        if ($authUser->role === 'proctor') {
            $this->authorizeProctor($authUser, $student, $exam);
        }

        $outcome = DB::transaction(function () use ($request, $authUser, $student, $cycle, $exam) {
            $state = $this->officialResults->evaluate($student, $cycle, $exam, true);

            if (!$state['ready_for_release']) {
                throw ValidationException::withMessages([
                    'result' => collect($state['blockers'])->pluck('message')->all(),
                ]);
            }

            if ($state['is_released']) {
                return [
                    'already_released' => true,
                    'released_count' => 0,
                    'required_competencies' => $state['required_competencies'],
                ];
            }

            $before = [];
            $releasedIds = [];
            foreach ($state['competencies'] as $competency) {
                $score = $competency['final_score_record'];
                $before[] = [
                    'final_score_id' => $score->id,
                    'competency' => $competency['key'],
                    'is_released' => (bool) $score->is_released,
                    'released_by' => $score->released_by,
                    'released_at' => $score->released_at?->toISOString(),
                ];

                $score->update([
                    'is_released' => true,
                    'released_at' => now(),
                    'released_by' => $authUser->id,
                ]);
                $releasedIds[] = $score->id;
            }

            AuditLog::create([
                'user_id' => $authUser->id,
                'action' => 'release_official_result',
                'resource_type' => 'Exam',
                'resource_id' => $exam->id,
                'old_values' => [
                    'student_id' => $student->id,
                    'cycle_id' => $cycle->id,
                    'scores' => $before,
                ],
                'new_values' => [
                    'student_id' => $student->id,
                    'cycle_id' => $cycle->id,
                    'exam_id' => $exam->id,
                    'required_competencies' => $state['required_competencies'],
                    'released_final_score_ids' => $releasedIds,
                ],
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return [
                'already_released' => false,
                'released_count' => count($releasedIds),
                'required_competencies' => $state['required_competencies'],
            ];
        });

        return response()->json([
            'message' => $outcome['already_released']
                ? 'The official result was already released for this assessment scope.'
                : 'The complete Individual Revalida Result has been officially released.',
            ...$outcome,
        ]);
    }

    private function resolveScope(Request $request, int|string $studentId): array
    {
        $validated = $request->validate([
            'cycle_id' => ['required', 'integer', 'exists:revalida_cycles,id'],
            'exam_id' => ['required', 'integer', 'exists:exams,id'],
        ]);

        $student = User::whereKey($studentId)->where('role', 'student')->firstOrFail();
        $cycle = RevalidaCycle::findOrFail($validated['cycle_id']);
        $exam = Exam::with('revalidaCycle')->findOrFail($validated['exam_id']);

        if ((int) $exam->revalida_cycle_id !== (int) $cycle->id) {
            throw ValidationException::withMessages([
                'exam_id' => ['The selected examination does not belong to the selected Revalida cycle.'],
            ]);
        }

        return [$student, $cycle, $exam];
    }

    private function authorizeResultAccess(User $authUser, User $student, Exam $exam): void
    {
        if ($authUser->role === 'student') {
            abort_unless((int) $authUser->id === (int) $student->id, 403, 'Students can only access their own assessment result.');
            return;
        }

        if ($authUser->role === 'proctor') {
            $this->authorizeProctor($authUser, $student, $exam);
            return;
        }

        abort_unless($authUser->role === 'admin', 403, 'Unauthorized.');
    }

    private function authorizeProctor(User $proctor, User $student, Exam $exam): void
    {
        $isAssigned = RoomAssignment::query()
            ->where('proctor_user_id', $proctor->id)
            ->where('student_user_id', $student->id)
            ->where('exam_id', $exam->id)
            ->whereNotNull('room_id')
            ->exists();

        abort_unless($isAssigned, 403, 'You are not assigned to this student and examination.');
    }

    private function competencyMetadata(string $key): array
    {
        return match ($key) {
            'word' => ['name' => 'Word Processing', 'desc' => 'Technical Documentation and Formatting'],
            'spreadsheet' => ['name' => 'Spreadsheet', 'desc' => 'Data Modeling and Analytical Formulas'],
            'database' => ['name' => 'Database', 'desc' => 'SQL Schema, Relational Constraints, and Queries'],
            'programming' => ['name' => 'Programming', 'desc' => 'Algorithmic Problem Solving and Execution'],
            default => ['name' => ucwords(str_replace('_', ' ', $key)), 'desc' => 'Assigned competency evaluation'],
        };
    }
}
