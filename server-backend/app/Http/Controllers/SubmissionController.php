<?php
namespace App\Http\Controllers;

use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class SubmissionController extends Controller
{
    public function index()
    {
        $user = auth('api')->user();
        if ($user->role === 'student') {
            $submissions = Submission::with('files', 'exam')->where('student_id', $user->id)->latest()->get();
        } else {
            $submissions = Submission::with('files', 'exam', 'student')->latest()->get();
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

        $submission = Submission::create([
            'student_id'   => auth('api')->id(),
            'exam_id'      => $request->exam_id,
            'skill_area'   => $request->skill_area,
            'status'       => 'submitted',
            'submitted_at' => now(),
        ]);

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('submissions/' . $submission->id, 'local');
            SubmissionFile::create([
                'submission_id' => $submission->id,
                'file_type'     => $file->getClientOriginalExtension(),
                'file_path'     => $path,
                'original_name' => $file->getClientOriginalName(),
                'file_size'     => $file->getSize(),
                'mime_type'     => $file->getMimeType(),
            ]);
        }

        AuditLog::create(['user_id' => auth('api')->id(), 'action' => 'create_submission', 'resource_type' => 'Submission', 'resource_id' => $submission->id]);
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
}
