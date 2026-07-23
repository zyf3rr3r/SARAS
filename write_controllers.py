#!/usr/bin/env python3
"""Write all SARAS Laravel controllers."""

import os

base = "/home/ubuntu/SARAS/server-backend/app/Http/Controllers"

controllers = {}

controllers["ExamController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Exam;
use App\\Models\\ExamSkill;
use App\\Models\\AuditLog;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Validator;

class ExamController extends Controller
{
    public function index()
    {
        $exams = Exam::with(\'skills\', \'creator\')->latest()->get();
        return response()->json($exams);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            \'name\'       => \'required|string|max:255\',
            \'code\'       => \'required|string|unique:exams\',
            \'year_level\' => \'nullable|string\',
            \'date\'       => \'nullable|date\',
            \'deadline\'   => \'nullable|date\',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $exam = Exam::create([
            \'name\'       => $request->name,
            \'code\'       => $request->code,
            \'year_level\' => $request->year_level,
            \'date\'       => $request->date,
            \'deadline\'   => $request->deadline,
            \'status\'     => \'draft\',
            \'created_by\' => auth(\'api\')->id(),
        ]);

        if ($request->has(\'skills\')) {
            foreach ($request->skills as $skill) {
                ExamSkill::create([
                    \'exam_id\'          => $exam->id,
                    \'skill_type\'       => $skill[\'skill_type\'],
                    \'task_description\' => $skill[\'task_description\'] ?? null,
                ]);
            }
        }

        AuditLog::create([\'user_id\' => auth(\'api\')->id(), \'action\' => \'create_exam\', \'resource_type\' => \'Exam\', \'resource_id\' => $exam->id]);
        return response()->json($exam->load(\'skills\'), 201);
    }

    public function show($id)
    {
        $exam = Exam::with(\'skills\', \'creator\')->findOrFail($id);
        return response()->json($exam);
    }

    public function update(Request $request, $id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update($request->only([\'name\', \'code\', \'year_level\', \'date\', \'deadline\']));
        return response()->json($exam);
    }

    public function destroy($id)
    {
        Exam::findOrFail($id)->delete();
        return response()->json([\'message\' => \'Exam deleted\']);
    }

    public function activate($id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update([\'status\' => \'active\']);
        return response()->json([\'message\' => \'Exam activated\', \'exam\' => $exam]);
    }

    public function close($id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update([\'status\' => \'closed\']);
        return response()->json([\'message\' => \'Exam closed\', \'exam\' => $exam]);
    }

    public function skills($id)
    {
        $exam = Exam::with(\'skills\')->findOrFail($id);
        return response()->json($exam->skills);
    }
}
'''

controllers["SubmissionController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Submission;
use App\\Models\\SubmissionFile;
use App\\Models\\AuditLog;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Storage;
use Illuminate\\Support\\Facades\\Validator;

class SubmissionController extends Controller
{
    public function index()
    {
        $user = auth(\'api\')->user();
        if ($user->role === \'student\') {
            $submissions = Submission::with(\'files\', \'exam\')->where(\'student_id\', $user->id)->latest()->get();
        } else {
            $submissions = Submission::with(\'files\', \'exam\', \'student\')->latest()->get();
        }
        return response()->json($submissions);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            \'exam_id\'    => \'required|exists:exams,id\',
            \'skill_area\' => \'required|in:word,spreadsheet,programming,database\',
            \'file\'       => \'required|file|max:51200\',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $submission = Submission::create([
            \'student_id\'   => auth(\'api\')->id(),
            \'exam_id\'      => $request->exam_id,
            \'skill_area\'   => $request->skill_area,
            \'status\'       => \'submitted\',
            \'submitted_at\' => now(),
        ]);

        if ($request->hasFile(\'file\')) {
            $file = $request->file(\'file\');
            $path = $file->store(\'submissions/\' . $submission->id, \'local\');
            SubmissionFile::create([
                \'submission_id\' => $submission->id,
                \'file_type\'     => $file->getClientOriginalExtension(),
                \'file_path\'     => $path,
                \'original_name\' => $file->getClientOriginalName(),
                \'file_size\'     => $file->getSize(),
                \'mime_type\'     => $file->getMimeType(),
            ]);
        }

        AuditLog::create([\'user_id\' => auth(\'api\')->id(), \'action\' => \'create_submission\', \'resource_type\' => \'Submission\', \'resource_id\' => $submission->id]);
        return response()->json($submission->load(\'files\'), 201);
    }

    public function show($id)
    {
        $submission = Submission::with(\'files\', \'exam\', \'student\', \'deterministicChecks\', \'aiAssessment\', \'finalScore\')->findOrFail($id);
        return response()->json($submission);
    }

    public function update(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $submission->update($request->only([\'status\']));
        return response()->json($submission);
    }

    public function destroy($id)
    {
        $submission = Submission::findOrFail($id);
        if ($submission->status !== \'submitted\') {
            return response()->json([\'error\' => \'Cannot delete a graded submission\'], 403);
        }
        $submission->delete();
        return response()->json([\'message\' => \'Submission deleted\']);
    }

    public function files($id)
    {
        $submission = Submission::findOrFail($id);
        return response()->json($submission->files);
    }

    public function downloadFile($id, $fileId)
    {
        $file = SubmissionFile::where(\'submission_id\', $id)->findOrFail($fileId);
        return Storage::download($file->file_path, $file->original_name);
    }
}
'''

controllers["GradingController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Submission;
use App\\Models\\DeterministicCheck;
use App\\Models\\AiAssessment;
use App\\Models\\FinalScore;
use App\\Models\\AuditLog;
use Illuminate\\Http\\Request;

class GradingController extends Controller
{
    /**
     * Run deterministic checks on a submission.
     * In production this would dispatch a job to parse DOCX/XLSX/Code/SQL.
     */
    public function runChecks($id)
    {
        $submission = Submission::findOrFail($id);
        $submission->update([\'status\' => \'processing\']);

        // Simulate deterministic checks (replace with real parsers in production)
        $checks = $this->simulateChecks($submission->skill_area);
        foreach ($checks as $check) {
            DeterministicCheck::updateOrCreate(
                [\'submission_id\' => $submission->id, \'check_type\' => $check[\'check_type\']],
                $check
            );
        }

        $submission->update([\'status\' => \'checks_done\']);
        return response()->json([\'message\' => \'Checks completed\', \'checks\' => $checks]);
    }

    public function getChecks($id)
    {
        $checks = DeterministicCheck::where(\'submission_id\', $id)->get();
        return response()->json($checks);
    }

    /**
     * Run AI assessment via Ollama.
     * In production this calls the Ollama HTTP API.
     */
    public function runAiAssessment($id)
    {
        $submission = Submission::with(\'files\')->findOrFail($id);

        $modelMap = [
            \'word\'        => \'llama3.1\',
            \'spreadsheet\' => \'qwen3\',
            \'programming\' => \'qwen2.5-coder\',
            \'database\'    => \'qwen2.5-coder\',
        ];
        $model = $modelMap[$submission->skill_area] ?? \'llama3.1\';

        // Simulate AI assessment (replace with real Ollama call in production)
        $score = rand(60, 98);
        $confidence = rand(75, 99);

        $assessment = AiAssessment::updateOrCreate(
            [\'submission_id\' => $submission->id],
            [
                \'model_used\'  => $model,
                \'score\'       => $score,
                \'confidence\'  => $confidence,
                \'feedback\'    => $this->generateFeedback($submission->skill_area, $score),
                \'assessed_at\' => now(),
            ]
        );

        $submission->update([\'status\' => \'ai_done\']);

        // Auto-create provisional score
        FinalScore::updateOrCreate(
            [\'submission_id\' => $submission->id],
            [
                \'ai_score\'    => $score,
                \'final_score\' => $score,
                \'status\'      => \'provisional\',
            ]
        );

        $submission->update([\'status\' => \'provisional\']);
        return response()->json($assessment);
    }

    public function getAiAssessment($id)
    {
        $assessment = AiAssessment::where(\'submission_id\', $id)->firstOrFail();
        return response()->json($assessment);
    }

    public function startGrading($id)
    {
        $this->runChecks($id);
        return $this->runAiAssessment($id);
    }

    public function gradingStatus($id)
    {
        $submission = Submission::with(\'deterministicChecks\', \'aiAssessment\', \'finalScore\')->findOrFail($id);
        return response()->json([
            \'status\'      => $submission->status,
            \'checks\'      => $submission->deterministicChecks,
            \'ai\'          => $submission->aiAssessment,
            \'final_score\' => $submission->finalScore,
        ]);
    }

    public function confirmScore(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $finalScore = FinalScore::where(\'submission_id\', $id)->firstOrFail();

        $finalScore->update([
            \'faculty_score\'    => $request->faculty_score ?? $finalScore->ai_score,
            \'final_score\'      => $request->faculty_score ?? $finalScore->ai_score,
            \'faculty_feedback\' => $request->feedback,
            \'reviewed_by\'      => auth(\'api\')->id(),
            \'status\'           => $request->has(\'faculty_score\') ? \'overridden\' : \'confirmed\',
            \'confirmed_at\'     => now(),
        ]);

        $submission->update([\'status\' => \'graded\']);

        AuditLog::create([
            \'user_id\'       => auth(\'api\')->id(),
            \'action\'        => \'confirm_score\',
            \'resource_type\' => \'Submission\',
            \'resource_id\'   => $submission->id,
        ]);

        return response()->json([\'message\' => \'Score confirmed\', \'final_score\' => $finalScore]);
    }

    private function simulateChecks(string $skillArea): array
    {
        $checksByArea = [
            \'word\'        => [\'document_structure\', \'formatting\', \'word_count\', \'content_requirements\'],
            \'spreadsheet\' => [\'formula_presence\', \'data_validation\', \'chart_presence\', \'cell_values\'],
            \'programming\' => [\'syntax_validation\', \'code_structure\', \'required_imports\', \'code_execution\'],
            \'database\'    => [\'query_syntax\', \'query_execution\', \'result_validation\', \'schema_compliance\'],
        ];

        $checks = [];
        foreach ($checksByArea[$skillArea] ?? [] as $checkType) {
            $passed = rand(0, 10) > 2;
            $checks[] = [
                \'submission_id\' => null,
                \'check_type\'    => $checkType,
                \'status\'        => $passed ? \'passed\' : \'failed\',
                \'score\'         => $passed ? rand(8, 10) : rand(0, 5),
                \'details\'       => json_encode([\'message\' => $passed ? \'Check passed\' : \'Check failed\']),
            ];
        }
        return $checks;
    }

    private function generateFeedback(string $skillArea, int $score): string
    {
        if ($score >= 90) return "Excellent work on the $skillArea task. All major requirements met with high quality.";
        if ($score >= 75) return "Good work on the $skillArea task. Most requirements met with minor issues.";
        if ($score >= 60) return "Satisfactory work on the $skillArea task. Several areas need improvement.";
        return "The $skillArea submission needs significant improvement. Please review the requirements.";
    }
}
'''

controllers["RubricController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Rubric;
use App\\Models\\RubricCriterion;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Validator;

class RubricController extends Controller
{
    public function index()
    {
        return response()->json(Rubric::with(\'criteria\', \'exam\')->latest()->get());
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            \'exam_id\'  => \'required|exists:exams,id\',
            \'name\'     => \'nullable|string\',
            \'criteria\' => \'nullable|array\',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $rubric = Rubric::create([
            \'exam_id\'    => $request->exam_id,
            \'name\'       => $request->name,
            \'created_by\' => auth(\'api\')->id(),
            \'version\'    => 1,
        ]);

        if ($request->has(\'criteria\')) {
            foreach ($request->criteria as $criterion) {
                RubricCriterion::create(array_merge($criterion, [\'rubric_id\' => $rubric->id]));
            }
        }

        return response()->json($rubric->load(\'criteria\'), 201);
    }

    public function show($id)
    {
        return response()->json(Rubric::with(\'criteria\', \'exam\')->findOrFail($id));
    }

    public function update(Request $request, $id)
    {
        $rubric = Rubric::findOrFail($id);
        $rubric->update($request->only([\'name\']));
        return response()->json($rubric);
    }

    public function destroy($id)
    {
        Rubric::findOrFail($id)->delete();
        return response()->json([\'message\' => \'Rubric deleted\']);
    }

    public function templates()
    {
        return response()->json([
            [\'id\' => \'word_basic\', \'name\' => \'Word Processing Basic\', \'skill_type\' => \'word\'],
            [\'id\' => \'spreadsheet_basic\', \'name\' => \'Spreadsheet Basic\', \'skill_type\' => \'spreadsheet\'],
            [\'id\' => \'programming_basic\', \'name\' => \'Programming Basic\', \'skill_type\' => \'programming\'],
            [\'id\' => \'database_basic\', \'name\' => \'Database Basic\', \'skill_type\' => \'database\'],
        ]);
    }

    public function fromTemplate(Request $request)
    {
        $validator = Validator::make($request->all(), [
            \'template_id\' => \'required|string\',
            \'exam_id\'     => \'required|exists:exams,id\',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $rubric = Rubric::create([
            \'exam_id\'    => $request->exam_id,
            \'name\'       => $request->template_id,
            \'created_by\' => auth(\'api\')->id(),
            \'version\'    => 1,
        ]);

        return response()->json($rubric, 201);
    }
}
'''

controllers["FacultyController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Submission;
use App\\Models\\FinalScore;
use App\\Models\\AuditLog;
use Illuminate\\Http\\Request;

class FacultyController extends Controller
{
    public function reviewQueue()
    {
        $queue = Submission::with(\'student\', \'exam\', \'aiAssessment\', \'finalScore\')
            ->whereIn(\'status\', [\'provisional\', \'flagged\'])
            ->latest()
            ->get();
        return response()->json($queue);
    }

    public function dashboard()
    {
        return response()->json([
            \'total_submissions\'    => Submission::count(),
            \'pending_review\'       => Submission::whereIn(\'status\', [\'provisional\', \'flagged\'])->count(),
            \'graded\'               => Submission::where(\'status\', \'graded\')->count(),
            \'processing\'           => Submission::whereIn(\'status\', [\'submitted\', \'processing\', \'checks_done\', \'ai_done\'])->count(),
        ]);
    }

    public function getReview($id)
    {
        $submission = Submission::with(\'student\', \'exam\', \'files\', \'deterministicChecks\', \'aiAssessment\', \'finalScore\')->findOrFail($id);
        return response()->json($submission);
    }

    public function submitReview(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $finalScore = FinalScore::where(\'submission_id\', $id)->firstOrFail();

        $finalScore->update([
            \'faculty_score\'    => $request->faculty_score,
            \'final_score\'      => $request->faculty_score,
            \'faculty_feedback\' => $request->feedback,
            \'reviewed_by\'      => auth(\'api\')->id(),
            \'status\'           => \'confirmed\',
            \'confirmed_at\'     => now(),
        ]);

        $submission->update([\'status\' => \'graded\']);

        AuditLog::create([
            \'user_id\'       => auth(\'api\')->id(),
            \'action\'        => \'faculty_review\',
            \'resource_type\' => \'Submission\',
            \'resource_id\'   => $submission->id,
        ]);

        return response()->json([\'message\' => \'Review submitted\', \'final_score\' => $finalScore]);
    }

    public function updateReview(Request $request, $id)
    {
        $finalScore = FinalScore::where(\'submission_id\', $id)->firstOrFail();
        $finalScore->update($request->only([\'faculty_score\', \'faculty_feedback\']));
        if ($request->has(\'faculty_score\')) {
            $finalScore->update([\'final_score\' => $request->faculty_score, \'status\' => \'overridden\']);
        }
        return response()->json($finalScore);
    }
}
'''

controllers["AnalyticsController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Submission;
use App\\Models\\FinalScore;
use App\\Models\\Exam;
use Illuminate\\Http\\Request;

class AnalyticsController extends Controller
{
    public function examOverview($id)
    {
        $exam = Exam::findOrFail($id);
        $submissions = Submission::where(\'exam_id\', $id)->with(\'finalScore\')->get();

        $total = $submissions->count();
        $graded = $submissions->where(\'status\', \'graded\')->count();
        $avgScore = $submissions->whereNotNull(\'finalScore.final_score\')
            ->avg(fn($s) => $s->finalScore?->final_score);

        return response()->json([
            \'exam\'        => $exam,
            \'total\'       => $total,
            \'graded\'      => $graded,
            \'pending\'     => $total - $graded,
            \'avg_score\'   => round($avgScore ?? 0, 2),
        ]);
    }

    public function bySkill($id)
    {
        $skills = [\'word\', \'spreadsheet\', \'programming\', \'database\'];
        $result = [];

        foreach ($skills as $skill) {
            $subs = Submission::where(\'exam_id\', $id)->where(\'skill_area\', $skill)->with(\'finalScore\')->get();
            $result[$skill] = [
                \'count\'     => $subs->count(),
                \'avg_score\' => round($subs->avg(fn($s) => $s->finalScore?->final_score) ?? 0, 2),
            ];
        }

        return response()->json($result);
    }

    public function bySection($id)
    {
        $submissions = Submission::where(\'exam_id\', $id)->with(\'student\', \'finalScore\')->get();
        $grouped = $submissions->groupBy(fn($s) => $s->student?->section ?? \'Unknown\');

        $result = $grouped->map(fn($group) => [
            \'count\'     => $group->count(),
            \'avg_score\' => round($group->avg(fn($s) => $s->finalScore?->final_score) ?? 0, 2),
        ]);

        return response()->json($result);
    }

    public function studentHistory($id)
    {
        $submissions = Submission::where(\'student_id\', $id)->with(\'exam\', \'finalScore\')->latest()->get();
        return response()->json($submissions);
    }

    public function export(Request $request)
    {
        $submissions = Submission::with(\'student\', \'exam\', \'finalScore\')->get();
        $csv = "ID,Student,Exam,Skill,Status,Final Score\\n";
        foreach ($submissions as $s) {
            $csv .= implode(\',\', [
                $s->id,
                $s->student?->name ?? \'\',
                $s->exam?->name ?? \'\',
                $s->skill_area,
                $s->status,
                $s->finalScore?->final_score ?? \'\',
            ]) . "\\n";
        }
        return response($csv, 200, [
            \'Content-Type\'        => \'text/csv\',
            \'Content-Disposition\' => \'attachment; filename="saras_export.csv"\',
        ]);
    }
}
'''

controllers["RoomAssignmentController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\RoomAssignment;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Validator;

class RoomAssignmentController extends Controller
{
    public function index()
    {
        return response()->json(RoomAssignment::with(\'room\', \'instructor\')->latest()->get());
    }

    public function show($id)
    {
        return response()->json(RoomAssignment::with(\'room\', \'instructor\')->findOrFail($id));
    }

    public function lookup($studentId)
    {
        $assignment = RoomAssignment::with(\'room\', \'instructor\')->where(\'student_id\', $studentId)->first();
        if (!$assignment) return response()->json([\'error\' => \'No assignment found\'], 404);
        return response()->json($assignment);
    }

    public function update(Request $request, $id)
    {
        $assignment = RoomAssignment::findOrFail($id);
        $assignment->update($request->only([\'room_id\', \'instructor_id\', \'time_slot\', \'date\', \'section\']));
        return response()->json($assignment);
    }

    public function destroy($id)
    {
        RoomAssignment::findOrFail($id)->delete();
        return response()->json([\'message\' => \'Assignment deleted\']);
    }

    public function upload(Request $request)
    {
        $validator = Validator::make($request->all(), [\'file\' => \'required|file|mimes:csv,txt\']);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $file = $request->file(\'file\');
        $handle = fopen($file->getRealPath(), \'r\');
        $header = fgetcsv($handle);
        $count = 0;

        while (($row = fgetcsv($handle)) !== false) {
            $data = array_combine($header, $row);
            RoomAssignment::updateOrCreate(
                [\'student_id\' => $data[\'student_id\'] ?? $data[0]],
                [
                    \'student_name\' => $data[\'student_name\'] ?? $data[1] ?? \'\',
                    \'section\'      => $data[\'section\'] ?? $data[2] ?? null,
                    \'time_slot\'    => $data[\'time_slot\'] ?? $data[3] ?? null,
                    \'date\'         => $data[\'date\'] ?? $data[4] ?? null,
                ]
            );
            $count++;
        }

        fclose($handle);
        return response()->json([\'message\' => "$count assignments imported"]);
    }
}
'''

controllers["RoomController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\Room;
use Illuminate\\Http\\Request;

class RoomController extends Controller
{
    public function index()
    {
        return response()->json(Room::all());
    }

    public function store(Request $request)
    {
        $room = Room::create($request->only([\'name\', \'capacity\', \'time_slot\']));
        return response()->json($room, 201);
    }

    public function update(Request $request, $id)
    {
        $room = Room::findOrFail($id);
        $room->update($request->only([\'name\', \'capacity\', \'time_slot\']));
        return response()->json($room);
    }

    public function destroy($id)
    {
        Room::findOrFail($id)->delete();
        return response()->json([\'message\' => \'Room deleted\']);
    }
}
'''

controllers["AdminController.php"] = '''<?php
namespace App\\Http\\Controllers;

use App\\Models\\AuditLog;
use App\\Models\\User;
use Illuminate\\Http\\Request;
use Illuminate\\Support\\Facades\\Hash;

class AdminController extends Controller
{
    public function auditLogs(Request $request)
    {
        $logs = AuditLog::with(\'user\')->latest()->paginate(50);
        return response()->json($logs);
    }

    public function auditLog($id)
    {
        return response()->json(AuditLog::with(\'user\')->findOrFail($id));
    }

    public function users()
    {
        return response()->json(User::select([\'id\', \'name\', \'email\', \'role\', \'created_at\'])->get());
    }

    public function createUser(Request $request)
    {
        $user = User::create([
            \'name\'     => $request->name,
            \'email\'    => $request->email,
            \'password\' => Hash::make($request->password),
            \'role\'     => $request->role ?? \'student\',
        ]);
        return response()->json($user, 201);
    }

    public function updateUser(Request $request, $id)
    {
        $user = User::findOrFail($id);
        $data = $request->only([\'name\', \'email\', \'role\']);
        if ($request->has(\'password\')) $data[\'password\'] = Hash::make($request->password);
        $user->update($data);
        return response()->json($user);
    }

    public function deleteUser($id)
    {
        User::findOrFail($id)->delete();
        return response()->json([\'message\' => \'User deleted\']);
    }
}
'''

for filename, content in controllers.items():
    path = os.path.join(base, filename)
    with open(path, 'w') as f:
        f.write(content)
    print(f"Written: {filename}")

print("All controllers written!")
