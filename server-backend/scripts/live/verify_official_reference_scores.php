<?php

/**
 * Live Verification of Official 20-Point Reference Rubric Scores
 * Demonstrates exact reference file evaluation across all 4 competencies.
 */

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\User;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\RevalidaCycle;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\FinalScore;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\AuditLog;
use App\Services\EvaluationOrchestratorService;
use GuzzleHttp\Client;

echo "=========================================================\n";
echo "   SARAS OFFICIAL 20-POINT REFERENCE SCORE VERIFICATION  \n";
echo "=========================================================\n\n";

$client = new Client([
    'base_uri'    => 'http://127.0.0.1:8000',
    'http_errors' => false,
    'headers'     => ['Accept' => 'application/json'],
    'timeout'     => 60,
]);

$login = function ($identifier, $password) use ($client) {
    $resp = $client->post('/api/auth/login', [
        'json' => ['identifier' => $identifier, 'password' => $password],
    ]);
    if ($resp->getStatusCode() === 200) {
        $body = json_decode((string) $resp->getBody(), true);
        return $body['access_token'] ?? null;
    }
    return null;
};

// 1. Authenticate Demo Users
$student = User::where('student_id', '2026-57942')->first() ?? User::where('role', 'student')->firstOrFail();
$proctor = User::where('role', 'proctor')->firstOrFail();
$admin   = User::where('role', 'admin')->firstOrFail();

$studentToken = auth('api')->tokenById($student->id);
$proctorToken = auth('api')->tokenById($proctor->id);

echo "1. Authenticated Accounts:\n";
echo "   Student: {$student->name} ({$student->student_id})\n";
echo "   Proctor: {$proctor->name} ({$proctor->email})\n\n";

// 2. Setup Dedicated Exam with 20-Point Reference Rubrics
$cycle = RevalidaCycle::firstOrCreate(
    ['school_year_label' => 'AY 2026-2027 Official Demo'],
    ['start_date' => now()->startOfYear(), 'end_date' => now()->endOfYear(), 'is_active' => true]
);

$exam = Exam::firstOrCreate(
    ['code' => 'REVAL-20PT-OFFICIAL'],
    [
        'revalida_cycle_id' => $cycle->id,
        'name'              => 'Official 20-Point Revalida Exam',
        'academic_year'     => '2026-2027',
        'semester'          => '2nd Semester',
        'program'           => 'BSIT',
        'year_level'        => 4,
        'date'              => now()->toDateString(),
        'is_active'         => true,
        'created_by'        => $admin->id,
    ]
);

$room = Room::firstOrCreate(['name' => 'Computer Laboratory 1'], ['capacity' => 40]);

foreach (['word', 'spreadsheet', 'database', 'programming'] as $skill) {
    ExamSkill::firstOrCreate(
        ['exam_id' => $exam->id, 'skill_type' => $skill],
        ['enabled' => true, 'time_limit_minutes' => 60]
    );
}

StudentRevalidaAssignment::updateOrCreate(
    ['student_id' => $student->id, 'revalida_cycle_id' => $cycle->id],
    ['exam_id' => $exam->id, 'status' => 'assigned']
);

RoomAssignment::updateOrCreate(
    ['student_user_id' => $student->id, 'exam_id' => $exam->id],
    [
        'student_id'      => $student->student_id,
        'student_name'    => $student->name,
        'room_id'         => $room->id,
        'proctor_user_id' => $proctor->id,
        'seat_number'     => 'SEAT-01',
    ]
);

echo "2. Configured Revalida Exam #{$exam->id} ({$exam->code})\n\n";

// 3. Seed Authoritative 20-Point Rubrics
echo "3. Seeding Authoritative 20-Point Rubrics for Exam #{$exam->id}:\n";
$rubric = Rubric::firstOrCreate(
    ['exam_id' => $exam->id],
    ['name' => 'Official 20-Point Assessment Rubric', 'created_by' => $admin->id, 'version' => 1]
);
$rubric->criteria()->delete();

// A. Word Processing Criteria (20 pts max)
$wpCriteria = [
    ['WP-01', 'Document title formatted in Heading 1', 4, ['check' => 'document_title']],
    ['WP-02', 'Introduction section present', 3, ['check' => 'section_heading', 'heading' => 'Introduction']],
    ['WP-03', 'Objectives section present', 3, ['check' => 'section_heading', 'heading' => 'Objectives']],
    ['WP-04', 'Conclusion section present', 4, ['check' => 'section_heading', 'heading' => 'Conclusion']],
    ['WP-05', 'Consistent body typography', 3, ['check' => 'consistent_body_font']],
    ['WP-06', 'Page number field present in footer', 3, ['check' => 'page_number_field']],
];
foreach ($wpCriteria as $idx => [$code, $label, $pts, $rule]) {
    RubricCriterion::create([
        'rubric_id' => $rubric->id, 'skill_type' => 'word', 'criterion_code' => $code,
        'criteria' => $label, 'description' => $label, 'eval_type' => 'deterministic',
        'weight' => $pts * 5, 'max_points' => $pts, 'sort_order' => $idx + 1, 'rule_config' => $rule,
    ]);
}

// B. Spreadsheet Criteria (20 pts max)
$ssCriteria = [
    ['SS-01', 'Worksheet Sales Report exists', 3, ['check' => 'required_worksheet', 'sheet' => 'Sales Report']],
    ['SS-02', 'Headers: Item, Quantity, Unit Price, Line Total', 3, ['check' => 'required_headers', 'sheet' => 'Sales Report', 'header_row' => 1, 'headers' => ['Item', 'Quantity', 'Unit Price', 'Line Total']]],
    ['SS-03', 'Input data rows match reference inventory', 4, ['check' => 'reference_input_data', 'sheet' => 'Sales Report', 'start_row' => 2, 'columns' => ['A', 'B', 'C'], 'rows' => [['Keyboard', 3, 750], ['Mouse', 5, 350], ['USB Drive', 4, 420], ['Headset', 2, 1450], ['Webcam', 1, 2350]]]],
    ['SS-04', 'Line total formula in D2:D6', 5, ['check' => 'line_total_formulas', 'sheet' => 'Sales Report', 'formulas' => ['D2' => 'B2*C2', 'D3' => 'B3*C3', 'D4' => 'B4*C4', 'D5' => 'B5*C5', 'D6' => 'B6*C6']]],
    ['SS-05', 'Grand total formula SUM(D2:D6)', 3, ['check' => 'grand_total_formula', 'sheet' => 'Sales Report', 'cell' => 'D7', 'expected' => 'SUM(D2:D6)']],
    ['SS-06', 'Currency peso formatting applied', 2, ['check' => 'peso_number_formatting', 'sheet' => 'Sales Report', 'symbol' => '₱', 'cells' => ['C2', 'C3', 'C4', 'C5', 'C6', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7']]],
];
foreach ($ssCriteria as $idx => [$code, $label, $pts, $rule]) {
    RubricCriterion::create([
        'rubric_id' => $rubric->id, 'skill_type' => 'spreadsheet', 'criterion_code' => $code,
        'criteria' => $label, 'description' => $label, 'eval_type' => 'deterministic',
        'weight' => $pts * 5, 'max_points' => $pts, 'sort_order' => $idx + 1, 'rule_config' => $rule,
    ]);
}

// C. Database Criteria (20 pts max)
$dbCriteria = [
    ['DB-01', 'Table students created', 4, ['check' => 'db_table']],
    ['DB-02', 'Columns id, name, age, course, gpa', 4, ['check' => 'db_schema']],
    ['DB-03', 'Four reference student records inserted', 4, ['check' => 'db_records']],
    ['DB-04', 'Query project columns name, course, gpa', 4, ['check' => 'db_projection']],
    ['DB-05', 'WHERE gpa <= 1.75 ORDER BY gpa ASC', 4, ['check' => 'db_query_results']],
];
foreach ($dbCriteria as $idx => [$code, $label, $pts, $rule]) {
    RubricCriterion::create([
        'rubric_id' => $rubric->id, 'skill_type' => 'database', 'criterion_code' => $code,
        'criteria' => $label, 'description' => $label, 'eval_type' => 'deterministic',
        'weight' => $pts * 5, 'max_points' => $pts, 'sort_order' => $idx + 1, 'rule_config' => $rule,
    ]);
}

// D. Programming Criteria (20 pts max)
$progCriteria = [
    ['PROG-01', 'Syntax and compilability check', 4, ['check' => 'syntax']],
    ['PROG-02', 'Function signature count_even(numbers)', 4, ['check' => 'signature', 'function_name' => 'count_even']],
    ['PROG-03', 'Six unit test suite executions', 12, ['check' => 'test_cases']],
];
foreach ($progCriteria as $idx => [$code, $label, $pts, $rule]) {
    RubricCriterion::create([
        'rubric_id' => $rubric->id, 'skill_type' => 'programming', 'criterion_code' => $code,
        'criteria' => $label, 'description' => $label, 'eval_type' => 'deterministic',
        'weight' => $pts * 5, 'max_points' => $pts, 'sort_order' => $idx + 1, 'rule_config' => $rule,
    ]);
}
echo "   All four 20-point rubrics seeded successfully.\n\n";

// 4. File-Backed Reference Evaluation Across All 4 Competencies
echo "4. Running Full Evaluation with Actual Reference Files:\n";
$orchestrator = app(EvaluationOrchestratorService::class);

$submissions = [
    'word' => [
        'name'     => 'Word Processing (SARAS_Test05_Word_Processing_Sample.docx)',
        'path'     => base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx'),
        'filename' => 'SARAS_Test05_Word_Processing_Sample.docx',
        'ext'      => 'docx',
        'expected' => '14.0/20.0 (70.0%) -> RETAKE',
    ],
    'spreadsheet' => [
        'name'     => 'Spreadsheet (SARAS_Spreadsheet_Test01_Correct.xlsx)',
        'path'     => base_path('tests/Fixtures/Evaluation/SARAS_Spreadsheet_Test01_Correct.xlsx'),
        'filename' => 'SARAS_Spreadsheet_Test01_Correct.xlsx',
        'ext'      => 'xlsx',
        'expected' => '20.0/20.0 (100.0%) -> PASS',
    ],
    'database' => [
        'name'     => 'Database (SARAS_SQL_Test01_Correct.sql)',
        'path'     => base_path('tests/Fixtures/Evaluation/SARAS_SQL_Test01_Correct.sql'),
        'filename' => 'SARAS_SQL_Test01_Correct.sql',
        'ext'      => 'sql',
        'expected' => '20.0/20.0 (100.0%) -> PASS',
    ],
    'programming' => [
        'name'     => 'Programming (SARAS_Programming_01_Correct.py)',
        'path'     => base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.py'),
        'filename' => 'SARAS_Programming_01_Correct.py',
        'ext'      => 'py',
        'expected' => '20.0/20.0 (100.0%) -> PASS',
    ],
];

$subsMap = [];

foreach ($submissions as $skill => $meta) {
    echo "   Evaluating {$meta['name']}...\n";
    $sub = Submission::updateOrCreate(
        ['student_id' => $student->id, 'exam_id' => $exam->id, 'skill_area' => $skill],
        ['status' => 'submitted', 'submitted_at' => now()]
    );

    // Attach SubmissionFile
    $bytes = file_get_contents($meta['path']);
    $relPath = "submissions/{$sub->id}/{$meta['filename']}";
    \Illuminate\Support\Facades\Storage::disk('local')->put($relPath, $bytes);

    SubmissionFile::updateOrCreate(
        ['submission_id' => $sub->id],
        [
            'file_type'        => $meta['ext'],
            'file_path'        => $relPath,
            'original_name'    => $meta['filename'],
            'file_size'        => strlen($bytes),
            'mime_type'        => 'application/octet-stream',
            'file_hash_sha256' => hash('sha256', $bytes),
        ]
    );

    $evalResult = $orchestrator->evaluateSubmission($sub, $student->id);
    $fs = $evalResult['final_score'];
    $subsMap[$skill] = $evalResult['submission'];

    $pts = $fs?->awarded_points ?? 0.0;
    $max = $fs?->max_points ?? 20.0;
    $pct = $fs?->percentage_score ?? round(($pts / $max) * 100, 2);
    $status = $pct >= 75.0 ? 'PASS' : 'RETAKE';

    echo sprintf("     Evaluated: %.1f/%.1f pts (%.1f%%) -> %s\n", $pts, $max, $pct, $status);
    echo sprintf("     Expected:  %s\n", $meta['expected']);
}

// 5. Proctor Confirmation
echo "\n5. Proctor Confirmation Across All 4 Competencies:\n";
foreach ($subsMap as $skill => $sub) {
    $fs = FinalScore::where('submission_id', $sub->id)->firstOrFail();
    $score = $fs->awarded_points;
    $fs->update([
        'status'            => 'confirmed',
        'unresolved_points' => 0.0,
        'final_score'       => $score,
        'faculty_score'     => $score,
        'proctor_score'     => $score,
        'percentage_score'  => round(($score / $fs->max_points) * 100, 2),
        'reviewed_by'       => $proctor->id,
        'confirmed_at'      => now(),
    ]);
    $sub->update(['status' => 'graded']);
    echo "   Confirmed {$skill}: {$score}/{$fs->max_points} pts\n";
}

// 6. Release Official Results
echo "\n6. Releasing Official Results via Proctor API:\n";
$releaseResp = $client->post("/api/proctor/students/{$student->id}/release?cycle_id={$cycle->id}&exam_id={$exam->id}", [
    'headers' => ['Authorization' => "Bearer {$proctorToken}"],
]);
echo "   HTTP Status: " . $releaseResp->getStatusCode() . "\n";
echo "   Body: " . (string) $releaseResp->getBody() . "\n";

// 7. Student Summary & PDF Download
echo "\n7. Student Dashboard Summary & PDF Scorecard:\n";
$summaryResp = $client->get("/api/results/student/{$student->id}/summary?cycle_id={$cycle->id}&exam_id={$exam->id}", [
    'headers' => ['Authorization' => "Bearer {$studentToken}"],
]);
$summary = json_decode((string) $summaryResp->getBody(), true);
echo "   Summary HTTP: " . $summaryResp->getStatusCode() . "\n";
echo "   Is Released:  " . ($summary['is_released'] ? 'YES' : 'NO') . "\n";

foreach ($summary['competencies'] ?? [] as $comp) {
    $classification = $comp['percentage'] >= 75.0 ? 'PASS' : 'RETAKE';
    echo sprintf("     %-22s: %s/%s pts (%.1f%%) -> %s\n",
        $comp['name'],
        $comp['score'],
        $comp['max_score'],
        $comp['percentage'],
        $classification
    );
}

// PDF Download
$pdfResp = $client->get("/api/results/student/{$student->id}/pdf?cycle_id={$cycle->id}&exam_id={$exam->id}", [
    'headers' => ['Authorization' => "Bearer {$studentToken}"],
]);
echo "   PDF Scorecard HTTP: " . $pdfResp->getStatusCode() . " (" . strlen((string) $pdfResp->getBody()) . " bytes)\n";

echo "\n=========================================================\n";
echo "         OFFICIAL REFERENCE VERIFICATION COMPLETED       \n";
echo "=========================================================\n";
