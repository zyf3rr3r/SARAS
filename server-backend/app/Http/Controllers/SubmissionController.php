<?php

namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Jobs\ProcessGradingJob;
use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Support\ProctorAccess;
use App\Support\ItemizedScores;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use App\Services\FileParserService;

class SubmissionController extends Controller
{
    public function index()
    {
        $user = auth('api')->user();
        $submissions = ProctorAccess::submissionsFor($user)
            ->with('files', 'exam.revalidaCycle', 'exam.department', 'exam.program', 'exam.course', 'student', 'finalScore', 'aiAssessment')
            ->latest()
            ->get()
            ->map(fn (Submission $submission) => $this->appendItemizedScoring($submission, $user));
        return response()->json($submissions);
    }

    public function store(Request $request, \App\Services\SubmissionUploadValidatorService $uploadValidator)
    {
        abort_unless(auth('api')->user()?->role === 'student', 403, 'Only students can submit assessment files.');
        $validator = Validator::make($request->all(), [
            'exam_id'    => 'required|exists:exams,id',
            'skill_area' => 'required|string',
            'file'       => 'nullable|file|max:20480',
            'files'      => 'nullable|array',
            'files.*'    => 'file|max:20480',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        if (!$request->hasFile('file') && !$request->hasFile('files')) {
            return response()->json(['message' => 'Please upload at least one submission file.'], 422);
        }

        $exam = Exam::findOrFail($request->exam_id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);

        // 1. Check if Exam is active
        if ($exam->status !== 'active') {
            return response()->json([
                'message' => 'Submissions are locked. This examination is currently ' . strtoupper($exam->status) . '.',
            ], 422);
        }

        // 1b. Enforce configured examination deadline before accepting or storing any file
        if ($exam->deadline && now()->gt(Carbon::parse($exam->deadline))) {
            return response()->json([
                'message' => 'Submissions are closed. The configured examination deadline has passed.',
            ], 422);
        }

        // 2. Check if ExamSkill is enabled
        $skill = ExamSkill::where('exam_id', $exam->id)->where('skill_type', $request->skill_area)->first();
        if (!$skill || !$skill->enabled) {
            return response()->json([
                'message' => 'This competency is not enabled for the selected exam.',
            ], 422);
        }

        // 2b. Verify Active Assessment Session
        $sessionToken = $request->header('X-Assessment-Session-Token') ?? $request->input('session_token');
        if ($sessionToken) {
            $currentSession = \App\Models\ActiveAssessmentSession::where('session_token', $sessionToken)->first();
            if ($currentSession && in_array($currentSession->status, ['RESET_BY_PROCTOR', 'RESET_BY_ADMIN', 'TERMINATED'])) {
                return response()->json([
                    'error'   => 'Assessment Session Reset',
                    'message' => 'Your active assessment session was reset by your Proctor. Please start a new session on your authorized device.',
                ], 403);
            }
        }

        // 3. Collect upload files
        $uploadFiles = [];
        if ($request->hasFile('files')) {
            $uploadFiles = $request->file('files');
        } elseif ($request->hasFile('file')) {
            $uploadFiles = [$request->file('file')];
        }

        // 4. Validate official competency scope, container structure, size limits, and SHA-256 hash
        $validation = $uploadValidator->validateSubmissionUpload(
            (string) $request->skill_area,
            $uploadFiles,
            $skill?->programming_language
        );
        if (!$validation['valid']) {
            return response()->json([
                'message' => $validation['message'] ?? 'Uploaded file failed validation.',
            ], 422);
        }

        $studentId = auth('api')->id();
        $customName = $request->input('file_name');
        $hashes = $validation['hashes'] ?? [];
        $storedPaths = [];

        try {
            $submission = DB::transaction(function () use ($request, $studentId, $uploadFiles, $customName, $hashes, &$storedPaths) {
                $existing = Submission::where('student_id', $studentId)
                    ->where('exam_id', $request->exam_id)
                    ->where('skill_area', $request->skill_area)
                    ->lockForUpdate()
                    ->first();

                if ($existing) {
                    if (in_array($existing->status, ['graded', 'confirmed', 'official_released'], true)) {
                        abort(422, 'You have already submitted and completed your assessment for ' . strtoupper(str_replace('_', ' ', $request->skill_area)) . '. Re-submissions are locked once evaluated.');
                    }

                    if (in_array($existing->status, ['queued', 'checking', 'checked', 'ai_grading'], true)) {
                        abort(409, 'A submission for this competency is currently queued or being evaluated. Please wait for processing to finish.');
                    }

                    $submission = $existing;
                    $submission->update([
                        'status'       => 'queued',
                        'submitted_at' => now(),
                    ]);

                    $submission->files()->delete();
                } else {
                    $submission = Submission::create([
                        'student_id'   => $studentId,
                        'exam_id'      => $request->exam_id,
                        'skill_area'   => $request->skill_area,
                        'status'       => 'queued',
                        'submitted_at' => now(),
                    ]);
                }

                foreach ($uploadFiles as $idx => $f) {
                    $ext = strtolower($f->getClientOriginalExtension());
                    $origName = (count($uploadFiles) === 1 && !empty($customName)) ? $customName : $f->getClientOriginalName();
                    $path = $f->store('submissions/' . $submission->id, 'local');
                    $storedPaths[] = $path;

                    SubmissionFile::create([
                        'submission_id'    => $submission->id,
                        'file_type'        => $ext,
                        'file_path'        => $path,
                        'original_name'    => $origName,
                        'file_size'        => $f->getSize(),
                        'mime_type'        => $f->getMimeType(),
                        'file_hash_sha256' => $hashes[$idx] ?? null,
                    ]);
                }

                AuditLog::create([
                    'user_id'       => $studentId,
                    'action'        => 'create_submission',
                    'resource_type' => 'Submission',
                    'resource_id'   => $submission->id,
                    'new_values'    => [
                        'exam_id'    => (int) $request->exam_id,
                        'skill_area' => (string) $request->skill_area,
                        'status'     => 'queued',
                    ],
                ]);

                return $submission;
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $orphanPath) {
                Storage::disk('local')->delete($orphanPath);
            }
            throw $e;
        }

        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug('SubmissionController: Broadcast skipped: ' . $e->getMessage());
        }

        try {
            ProcessGradingJob::dispatch((int) $submission->id)->afterCommit();
        } catch (\Throwable $e) {
            Log::error("SubmissionController: Failed to dispatch grading job for submission {$submission->id}: " . $e->getMessage());
            $submission->update(['status' => 'grading_failed']);
        }

        return response()->json($submission->fresh('files'), 201);
    }

    public function show($id)
    {
        $user = auth('api')->user();
        $submission = Submission::with('files', 'exam.revalidaCycle', 'exam.department', 'exam.program', 'exam.course', 'student', 'deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);
        return response()->json($this->appendItemizedScoring($submission, $user));
    }

    private function appendItemizedScoring(Submission $submission, ?\App\Models\User $viewer): Submission
    {
        $canViewScores = $viewer?->role !== 'student' || (bool) ($submission->finalScore?->is_released ?? false);
        $itemized = ItemizedScores::formatForSubmission($submission);

        if (!$canViewScores) {
            $itemized['calculated_total'] = null;
            $itemized['awarded_points'] = null;
            $itemized['percentage_score'] = null;
            $itemized['criteria'] = array_map(fn (array $row) => [
                ...$row,
                'awarded_points'     => null,
                'points'             => null,
                'criterion_feedback' => null,
            ], $itemized['criteria'] ?? []);
        }

        $submission->setAttribute('itemized_scoring', $itemized);
        $submission->setAttribute('criterion_scores', $itemized['criteria'] ?? []);

        return $submission;
    }

    public function update(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        abort_unless(ProctorAccess::isAdministrator(auth('api')->user()), 403, 'Submission status is managed by the assessment workflow.');
        $request->validate(['status' => 'required|in:submitted,queued,checking,checked,ai_grading,provisional,flagged,graded,confirmed,grading_failed']);
        $submission->update($request->only(['status']));
        return response()->json($submission);
    }

    public function destroy($id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        abort_unless(ProctorAccess::isAdministrator(auth('api')->user()), 403, 'Only administrators can delete submissions.');
        if ($submission->status !== 'submitted') {
            return response()->json(['error' => 'Cannot delete a graded submission'], 403);
        }
        $submission->delete();
        return response()->json(['message' => 'Submission deleted']);
    }

    public function files($id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json($submission->files);
    }

    public function downloadFile(Request $request, $id, $fileId)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $file = SubmissionFile::where('submission_id', $id)->findOrFail($fileId);

        if (!Storage::exists($file->file_path)) {
            abort(404, 'File not found on storage server.');
        }

        if ($request->boolean('preview') || $request->query('disposition') === 'inline') {
            $ext = strtolower(pathinfo($file->original_name, PATHINFO_EXTENSION));
            $textExtensions = [
                'c', 'h', 'cpp', 'cc', 'java', 'py', 'sql', 'js', 'jsx',
                'ts', 'tsx', 'php', 'html', 'htm', 'css', 'json', 'xml',
                'txt', 'md', 'csv', 'yaml', 'yml'
            ];

            if (in_array($ext, $textExtensions, true)) {
                $mimeType = 'text/plain; charset=utf-8';
            } elseif ($ext === 'pdf') {
                $mimeType = 'application/pdf';
            } elseif (in_array($ext, ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'], true)) {
                $mimeType = Storage::mimeType($file->file_path) ?: 'image/' . ($ext === 'svg' ? 'svg+xml' : $ext);
            } else {
                $mimeType = Storage::mimeType($file->file_path) ?: 'application/octet-stream';
            }

            return Storage::response($file->file_path, $file->original_name, [
                'Content-Type' => $mimeType,
                'Content-Disposition' => 'inline; filename="' . addslashes($file->original_name) . '"',
            ]);
        }

        return Storage::download($file->file_path, $file->original_name);
    }

    /**
     * Parse and inspect office deliverables (Word DOCX, Excel XLSX, CSV) for in-system review.
     */
    public function inspectFile(Request $request, $id, $fileId, FileParserService $parser)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $file = SubmissionFile::where('submission_id', $id)->findOrFail($fileId);

        if (!Storage::exists($file->file_path)) {
            abort(404, 'File not found on storage server.');
        }

        $fullPath = Storage::path($file->file_path);
        $ext = strtolower(pathinfo($file->original_name, PATHINFO_EXTENSION));

        if (in_array($ext, ['docx', 'doc'])) {
            $data = $parser->parseDocxForPreview($fullPath);
            return response()->json([
                'type'      => 'docx',
                'file_name' => $file->original_name,
                'file_size' => $file->file_size,
                'data'      => $data,
            ]);
        }

        if (in_array($ext, ['xlsx', 'xls', 'csv'])) {
            $data = $parser->parseXlsxForPreview($fullPath);
            return response()->json([
                'type'      => 'xlsx',
                'file_name' => $file->original_name,
                'file_size' => $file->file_size,
                'data'      => $data,
            ]);
        }

        return response()->json([
            'type'      => 'unsupported',
            'file_name' => $file->original_name,
            'file_size' => $file->file_size,
        ]);
    }

    /**
     * Export official SMCC CCIS Revalida Assessment Sheet as a PDF.
     */
    public function exportPdf($id)
    {
        $user = auth('api')->user();
        $submission = Submission::with([
            'student',
            'exam',
            'files',
            'deterministicChecks',
            'aiAssessment',
            'finalScore',
        ])->findOrFail($id);
        ProctorAccess::requireSubmission($user, $submission);

        // Security requirement: Students cannot download unreleased results
        if ($user->role === 'student') {
            $isReleased = (bool) ($submission->finalScore?->is_released ?? false);
            if (!$isReleased) {
                return response()->json([
                    'error'   => 'Results Not Yet Released',
                    'message' => 'Your Revalida results have not been officially released yet. Please check back after Proctor validation.',
                ], 403);
            }
        }

        $roomAssignment = RoomAssignment::with('room', 'instructor', 'proctor')
            ->where('student_user_id', $submission->student_id)
            ->where('exam_id', $submission->exam_id)
            ->whereNotNull('room_id')
            ->first();

        $room = $roomAssignment?->room;

        $rubric = Rubric::where('exam_id', $submission->exam_id)
            ->with(['criteria' => function ($q) use ($submission) {
                $q->where('skill_type', $submission->skill_area);
            }])
            ->latest()
            ->first();

        $rubricCriteria = $rubric ? $rubric->criteria : collect();

        $data = [
            'submission'          => $submission,
            'student'             => $submission->student,
            'exam'                => $submission->exam,
            'roomAssignment'      => $roomAssignment,
            'room'                => $room,
            'deterministicChecks' => $submission->deterministicChecks,
            'aiAssessment'        => $submission->aiAssessment,
            'finalScore'          => $submission->finalScore,
            'rubricCriteria'      => $rubricCriteria,
            'itemizedScores'      => ItemizedScores::forFinalScore($submission->finalScore, $submission->aiAssessment),
        ];

        AuditLog::create([
            'user_id'       => $user?->id ?? $submission->student_id,
            'action'        => 'export_pdf',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
        ]);

        try {
            $pdf = Pdf::loadView('pdf.assessment_sheet', $data);
            $pdf->setPaper('A4', 'portrait');
            $cleanName = preg_replace('/[^A-Za-z0-9_\-]/', '_', $submission->student->name ?? 'Student');
            $fileName = "SMCC_Revalida_{$cleanName}_" . strtoupper($submission->skill_area) . ".pdf";

            if (request()->boolean('preview') || request()->boolean('stream') || request()->boolean('inline')) {
                return $pdf->stream($fileName);
            }

            return $pdf->download($fileName);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('PDF Assessment Sheet Export Error: ' . $e->getMessage(), [
                'submission_id' => $submission->id,
                'trace'         => $e->getTraceAsString(),
            ]);

            return response()->json([
                'error'   => 'Failed to generate PDF document: ' . $e->getMessage(),
                'details' => config('app.debug') ? $e->getTraceAsString() : null,
            ], 500);
        }
    }
}
