<?php

use App\Models\Submission;
use App\Models\User;
use App\Services\DatabaseSandboxService;
use App\Services\EvaluationOrchestratorService;
use App\Services\ProgrammingSandboxService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

if (PHP_SAPI !== 'cli' || !isset($app, $host, $id) || $host !== "saras-demo-$id-sql"
    || !User::where('student_id', '2026-00010')->exists() || Submission::count() !== 40
    || Submission::where('status', 'queued')->count() !== 40) {
    throw new RuntimeException('Use the fresh accuracy cohort.');
}

function probeProgram(string $lang, string $code): array
{
    $extra = [
        ['name' => 'single zero', 'values' => [0], 'expected' => 1],
        ['name' => 'negative pair', 'values' => [-12, -3], 'expected' => 1],
        ['name' => 'repetitions', 'values' => [8, 8, 8], 'expected' => 3],
        ['name' => 'late matches', 'values' => [1, 3, 5, 7, 8, 10], 'expected' => 2],
        ['name' => 'long mixed list', 'values' => [7, -6, 1, 0, 4, 4, 9, 2], 'expected' => 5],
    ];
    $sandbox = app(ProgrammingSandboxService::class);
    $run = $sandbox->runTestSuite($lang, $code, $extra);
    if (empty($run['success']) || $run['total_tests'] !== count($extra) || !empty($run['compile_error'])) {
        throw new RuntimeException('Supplemental programming suite failed to run.');
    }
    return ['tests' => $run['tests'], 'passed' => $run['passed_tests']];
}

function probeQuery(int $submissionId, string $sql): array
{
    $extra = "INSERT INTO students (student_id, full_name, year_level) VALUES (100, 'Sam Chan', 2), (105, 'Tala Yu', 2);\n";
    $query = str_replace('SELECT s.student_id', $extra . 'SELECT s.student_id', $sql, $count);
    if ($count !== 1) {
        throw new RuntimeException('Could not locate the sample query.');
    }
    $expected = [['100', 'Sam Chan'], ['102', 'Ben Santos'], ['103', 'Cara Reyes'], ['105', 'Tala Yu']];
    $run = app(DatabaseSandboxService::class)->evaluateSubmission($submissionId, $query, expectedQuery: $expected);
    if (empty($run['success']) || !empty($run['execution_error'])) {
        throw new RuntimeException('Supplemental SQL query failed to run.');
    }
    return ['rows' => $run['query_rows'], 'matches' => $run['query_rows'] === $expected];
}

foreach (Submission::with(['files', 'student', 'rubric'])->orderBy('id')->get() as $submission) {
    $file = $submission->files->sole();
    $bytes = Storage::disk('local')->get($file->file_path);
    if (!is_string($bytes) || hash('sha256', $bytes) !== $file->file_hash_sha256
        || $submission->rubric->status !== 'approved' || $submission->rubric_version != 1) {
        throw new RuntimeException("Check stored file or rubric for submission {$submission->id}.");
    }
    app(EvaluationOrchestratorService::class)->runDeterministicChecks($submission);
    $score = $submission->finalScore()->sole();
    $marks = $submission->criterionScores()->pluck('awarded_points', 'criterion_code');
    $checks = [];
    foreach ($submission->deterministicChecks()->orderBy('criterion_code')->get() as $check) {
        $details = is_string($check->details) ? json_decode($check->details, true, 512, JSON_THROW_ON_ERROR) : $check->details;
        $code = $check->criterion_code;
        if ($check->evaluation_status === 'ERROR' || !$marks->has($code)
            || $marks[$code] != $check->score || ($marks[$code] === null) !== ($check->score === null)
            || isset($checks[$code]) || ($code === 'PROG-03' && (empty($details['success']) || ($details['total_tests'] ?? 0) !== 6))) {
            throw new RuntimeException("Invalid check for submission {$submission->id} $code.");
        }
        $checks[$code] = [
            'score' => $check->score, 'status' => $check->evaluation_status,
            'details' => array_intersect_key($details, array_flip([
                'message', 'evidence', 'tests', 'passed_tests', 'word_count', 'incorrect_formulas', 'body_fonts_observed',
                'additional_rows_ok',
            ])),
        ];
    }
    $probe = match ($submission->skill_area) {
        'database' => probeQuery($submission->id, $bytes),
        'programming' => probeProgram($file->file_type === 'py' ? 'python' : $file->file_type, $bytes),
        default => null,
    };
    echo json_encode([
        'student' => $submission->student->student_id, 'skill' => $submission->skill_area,
        'sha256' => $file->file_hash_sha256, 'checks' => $checks, 'total' => $score->final_score,
        'awarded' => $score->awarded_points, 'unresolved' => $score->unresolved_points,
        'maximum' => $score->max_points, 'probe' => $probe,
    ], JSON_THROW_ON_ERROR) . PHP_EOL;
}

$sql = DB::connection('eval_mysql');
if ($sql->select("SHOW DATABASES LIKE 'saras_eval_%'") || $sql->select("SELECT user FROM mysql.user WHERE user LIKE 'saras_u_%'")) {
    throw new RuntimeException('Unexpected SQL sandbox residue.');
}
