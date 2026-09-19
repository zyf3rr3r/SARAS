<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\SubmissionFile;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class SubmissionController extends Controller
{
    public function index()
    {
        $user = auth('api')->user();
        if ($user->role === 'student') {
            $submissions = Submission::with('files', 'exam', 'finalScore', 'aiAssessment')->where('student_id', $user->id)->latest()->get();
        } else {
            $submissions = Submission::with('files', 'exam', 'student', 'finalScore', 'aiAssessment')->latest()->get();
        }
        return response()->json($submissions);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'exam_id'    => 'required|exists:exams,id',
            'skill_area' => 'required|in:word,spreadsheet,programming,database',
            'file'       => 'required|file|max:51200',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $exam = Exam::findOrFail($request->exam_id);

        // 1. Check if Exam is active
        if ($exam->status !== 'active') {
            return response()->json([
                'message' => 'Submissions are locked. This examination is currently ' . strtoupper($exam->status) . '.',
            ], 422);
        }

        // 2. Check if Exam deadline has passed
        if ($exam->deadline && now()->greaterThan($exam->deadline)) {
            return response()->json([
                'message' => 'The examination submission deadline has expired. Submissions are now locked.',
            ], 422);
        }

        // 3. Check if ExamSkill is enabled
        $skill = ExamSkill::where('exam_id', $exam->id)->where('skill_type', $request->skill_area)->first();
        if ($skill && !$skill->enabled) {
            return response()->json([
                'message' => 'Submissions for the ' . strtoupper($request->skill_area) . ' skill area are currently disabled for this exam.',
            ], 422);
        }

        // 4. Validate file extension matches the skill area requirements
        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        $validExts = [
            'word'        => ['docx', 'doc'],
            'spreadsheet' => ['xlsx', 'xls', 'csv'],
            'programming' => ['py', 'java', 'cpp', 'c', 'cs', 'js', 'ts', 'zip'],
            'database'    => ['sql', 'db', 'sqlite'],
        ];
        if (!in_array($ext, $validExts[$request->skill_area] ?? [])) {
            return response()->json([
                'message' => "Invalid file format .{$ext} for " . strtoupper($request->skill_area) . ". Expected: " . implode(', ', $validExts[$request->skill_area]),
            ], 422);
        }

        $studentId = auth('api')->id();
        $existing = Submission::where('student_id', $studentId)
            ->where('exam_id', $request->exam_id)
            ->where('skill_area', $request->skill_area)
            ->first();

        if ($existing) {
            // If already graded or confirmed, do not allow re-submission
            if (in_array($existing->status, ['graded', 'confirmed'])) {
                return response()->json([
                    'message' => 'You have already submitted and completed your assessment for ' . strtoupper($request->skill_area) . '. Re-submissions are locked once evaluated.',
                ], 422);
            }

            // Otherwise, update existing submission instead of creating duplicate records
            $submission = $existing;
            $submission->update([
                'status'       => 'submitted',
                'submitted_at' => now(),
            ]);

            // Clean previous files for this submission to avoid clutter
            $submission->files()->delete();
        } else {
            $submission = Submission::create([
                'student_id'   => $studentId,
                'exam_id'      => $request->exam_id,
                'skill_area'   => $request->skill_area,
                'status'       => 'submitted',
                'submitted_at' => now(),
            ]);
        }

        $customName = $request->input('file_name');
        $originalName = !empty($customName) ? $customName : $file->getClientOriginalName();

        $path = $file->store('submissions/' . $submission->id, 'local');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => $ext,
            'file_path'     => $path,
            'original_name' => $originalName,
            'file_size'     => $file->getSize(),
            'mime_type'     => $file->getMimeType(),
        ]);

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'create_submission',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id
        ]);

        return response()->json($submission->load('files'), 201);
    }

    public function show($id)
    {
        $submission = Submission::with('files', 'exam', 'student', 'deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        return response()->json($submission);
    }

    public function update(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $submission->update($request->only(['status']));
        return response()->json($submission);
    }

    public function destroy($id)
    {
        $submission = Submission::findOrFail($id);
        if ($submission->status !== 'submitted') {
            return response()->json(['error' => 'Cannot delete a graded submission'], 403);
        }
        $submission->delete();
        return response()->json(['message' => 'Submission deleted']);
    }

    public function files($id)
    {
        $submission = Submission::findOrFail($id);
        return response()->json($submission->files);
    }

    public function downloadFile($id, $fileId)
    {
        $file = SubmissionFile::where('submission_id', $id)->findOrFail($fileId);
        return Storage::download($file->file_path, $file->original_name);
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

        if ($user && $user->role === 'student' && $submission->student_id !== $user->id) {
            return response()->json(['error' => 'Unauthorized to access this assessment sheet'], 403);
        }

        $roomAssignment = RoomAssignment::with('room', 'instructor')
            ->where('student_id', $submission->student->student_id ?? '2022-01438')
            ->orWhere('student_name', $submission->student->name ?? '')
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
