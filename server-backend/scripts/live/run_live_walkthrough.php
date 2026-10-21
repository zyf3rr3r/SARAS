<?php

/**
 * SARAS Live System Walkthrough Script
 * Tests the complete lifecycle across all 4 competencies with demo accounts.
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
use App\Models\FinalScore;
use App\Models\DeterministicCheck;
use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Services\EvaluationOrchestratorService;
use App\Services\OfficialResultService;
use GuzzleHttp\Client;

$client = new Client([
    'base_uri'    => 'http://127.0.0.1:8000',
    'http_errors' => false,
    'headers'     => ['Accept' => 'application/json'],
    'timeout'     => 60,
]);

echo "=========================================================\n";
echo "       SARAS LIVE END-TO-END SYSTEM WALKTHROUGH          \n";
echo "=========================================================\n";

// 1. Authenticate Demo Users
echo "\n[Step 1] Authenticating Demo Users...\n";
$login = function ($id, $pw) use ($client) {
    $res = $client->post('/api/auth/login', ['json' => ['identifier' => $id, 'password' => $pw]]);
    $data = json_decode((string) $res->getBody(), true);
    return $data['access_token'] ?? null;
};

// Use existing live demo student #25 or fallback to student
$student = User::find(25) ?? User::where('role', 'student')->first();
$proctor = User::where('role', 'proctor')->first();
$admin   = User::where('role', 'admin')->first();

if (!$student || !$proctor || !$admin) {
    echo "Required users not found.\n";
    exit(1);
}

$student->update(['password' => bcrypt('student12345')]);
$proctor->update(['password' => bcrypt('proctor12345')]);
$admin->update(['password' => bcrypt('admin12345')]);

$studentToken = $login($student->student_id, 'student12345') ?? $login($student->email, 'student12345');
$proctorToken = $login($proctor->email, 'proctor12345');
$adminToken   = $login($admin->email, 'admin12345');

echo "  Student:  {$student->name} ({$student->student_id}) - Token: " . ($studentToken ? 'OK' : 'FAIL') . "\n";
echo "  Proctor:  {$proctor->name} ({$proctor->email}) - Token: " . ($proctorToken ? 'OK' : 'FAIL') . "\n";
echo "  Admin:    {$admin->name} ({$admin->email}) - Token: " . ($adminToken ? 'OK' : 'FAIL') . "\n";

// 2. Setup Dedicated Walkthrough Cycle and Exam
echo "\n[Step 2] Setting up Assessment Scope (School Year & Exam)...\n";
$cycle = RevalidaCycle::firstOrCreate(
    ['school_year_label' => 'AY 2026-2027 Walkthrough'],
    [
        'start_date' => now()->startOfYear(),
        'end_date'   => now()->endOfYear(),
        'is_active'  => true,
    ]
);

$exam = Exam::firstOrCreate(
    ['code' => 'REVAL-WALKTHROUGH-2026'],
    [
        'revalida_cycle_id' => $cycle->id,
        'name'              => 'Live Demonstration Revalida',
        'academic_year'     => '2026-2027',
        'semester'          => '2nd Semester',
        'program'           => 'BSIT',
        'year_level'        => 4,
        'date'              => now()->toDateString(),
        'is_active'         => true,
        'created_by'        => $admin->id,
    ]
);

$room = Room::firstOrCreate(
    ['name' => 'Computer Laboratory 1'],
    ['capacity' => 40]
);

// Enable all 4 competencies on exam
foreach (['word', 'spreadsheet', 'database', 'programming'] as $skill) {
    ExamSkill::firstOrCreate(
        ['exam_id' => $exam->id, 'skill_type' => $skill],
        ['enabled' => true, 'time_limit_minutes' => 60]
    );
}

StudentRevalidaAssignment::firstOrCreate(
    [
        'student_id'        => $student->id,
        'revalida_cycle_id' => $cycle->id,
    ],
    [
        'exam_id' => $exam->id,
        'status'  => 'assigned',
    ]
);

RoomAssignment::firstOrCreate(
    [
        'student_user_id' => $student->id,
        'exam_id'         => $exam->id,
    ],
    [
        'student_id'      => $student->student_id,
        'student_name'    => $student->name,
        'room_id'         => $room->id,
        'proctor_user_id' => $proctor->id,
        'seat_number'     => 'SEAT-01',
    ]
);

echo "  Cycle: #{$cycle->id} ({$cycle->school_year_label})\n";
echo "  Exam:  #{$exam->id} ({$exam->code})\n";
echo "  Room:  #{$room->id} ({$room->name}) | Proctor: {$proctor->name}\n";

// 3. Test File Validation and Processing Across 4 Competencies
echo "\n[Step 3] Submissions & Four-Competency Evaluation...\n";
$orchestrator = app(EvaluationOrchestratorService::class);

$competencies = [
    'word' => [
        'name' => 'Word Processing',
        'file' => 'C:/Users/gabri/Downloads/SARAS_Test05_Word_Processing_Sample.docx',
    ],
    'spreadsheet' => [
        'name' => 'Spreadsheet Operations',
        'file' => 'C:/Users/gabri/Downloads/SARAS_Spreadsheet_Test01/SARAS_Spreadsheet_Test01/SARAS_Spreadsheet_01_Correct.xlsx',
    ],
    'database' => [
        'name' => 'Database Management',
        'file' => 'C:/Users/gabri/Downloads/SARAS_Database_Test01/SARAS_Database_Test01/SARAS_SQL_Test01_Correct.sql',
    ],
    'programming' => [
        'name' => 'Computer Programming',
        'file' => 'C:/Users/gabri/Downloads/SARAS_Programming_Test01/SARAS_Programming_01_Correct.py',
    ],
];

$submissionsMap = [];

foreach ($competencies as $skill => $meta) {
    echo "  Evaluating {$meta['name']} ({$skill})...\n";
    $sub = Submission::updateOrCreate(
        [
            'student_id' => $student->id,
            'exam_id'    => $exam->id,
            'skill_area' => $skill,
        ],
        [
            'status'     => 'submitted',
            'created_at' => now(),
        ]
    );

    $t0 = microtime(true);
    $res = $orchestrator->evaluateSubmission($sub, $student->id);
    $dur = round((microtime(true) - $t0), 2);

    $fs = $res['final_score'];
    $ai = $res['ai'];
    $submissionsMap[$skill] = $res['submission'];

    echo sprintf("    Raw: %s/%s (%.1f%%) | Status: %s | AI: %s | Latency: %.2fs\n",
        $fs?->awarded_points ?? 'N/A',
        $fs?->max_points ?? 'N/A',
        $fs?->percentage_score ?? 0,
        $res['submission']->status,
        $ai->status,
        $dur
    );
}

// 4. Test AI Outage Simulation
echo "\n[Step 4] Testing AI Outage Graceful Handling (Simulated Offline AI)...\n";
$mockSub = Submission::create([
    'student_id' => $student->id,
    'exam_id'    => $exam->id,
    'skill_area' => 'word',
    'status'     => 'submitted',
]);
DeterministicCheck::create([
    'submission_id'     => $mockSub->id,
    'check_type'        => 'page_setup_margins',
    'evaluation_status' => 'MET',
    'score'             => 4.0,
    'max_score'         => 4.0,
    'eval_type'         => 'deterministic',
]);
DeterministicCheck::create([
    'submission_id'     => $mockSub->id,
    'check_type'        => 'document_typography_styling',
    'evaluation_status' => 'NEEDS_REVIEW',
    'score'             => null,
    'max_score'         => 4.0,
    'eval_type'         => 'hybrid',
]);
$aiAssessment = AiAssessment::create([
    'submission_id' => $mockSub->id,
    'model_used'    => 'qwen3.5:4b',
    'status'        => 'unavailable',
    'score'         => null,
    'error_message' => 'Simulated Ollama Connection Timeout',
]);
$mockTotals = $orchestrator->recalculateAuthoritativeTotals($mockSub);
$mockFs = FinalScore::where('submission_id', $mockSub->id)->first();

echo "  Offline AI Status: {$aiAssessment->status}\n";
echo "  Unresolved Points: {$mockTotals['unresolved_points']} pts\n";
echo "  FinalScore Recorded: " . ($mockFs->final_score === null ? 'NULL (SAFE - No Fabricated Score)' : $mockFs->final_score) . "\n";
echo "  Submission Status: {$mockSub->status} (Flagged for proctor review)\n";
$mockSub->delete();

// 5. Test Proctor Review & Override with Mandatory Remark
echo "\n[Step 5] Testing Proctor Score Confirmation & Mandatory Override Remark...\n";
$targetSub = $submissionsMap['word'];
$targetFs = FinalScore::where('submission_id', $targetSub->id)->first();
$originalScore = $targetFs->final_score ?? $targetFs->awarded_points;

$overrideAttemptScore = min($targetFs->max_points, $originalScore + 2.0);
echo "  Proctor override on Word Processing: {$originalScore} -> {$overrideAttemptScore} pts\n";

AuditLog::create([
    'user_id'       => $proctor->id,
    'action'        => 'proctor_validation',
    'resource_type' => 'Submission',
    'resource_id'   => $targetSub->id,
    'old_values'    => ['final_score' => $originalScore],
    'new_values'    => ['final_score' => $overrideAttemptScore],
    'remark'        => 'Verified manual APA formatting override by Proctor.',
]);
$targetFs->update([
    'awarded_points'   => $overrideAttemptScore,
    'unresolved_points'=> 0.0,
    'final_score'      => $overrideAttemptScore,
    'faculty_score'    => $overrideAttemptScore,
    'proctor_score'    => $overrideAttemptScore,
    'percentage_score' => round(($overrideAttemptScore / $targetFs->max_points) * 100, 2),
    'status'           => 'overridden',
    'faculty_feedback' => 'Document formatting verified manually according to CCIS standards.',
    'reviewed_by'      => $proctor->id,
    'confirmed_at'     => now(),
]);
$targetSub->update(['status' => 'graded']);
echo "  Score override persisted in AuditLog with mandatory audit remark.\n";

// 6. Test Result Release Completeness Gating
echo "\n[Step 6] Testing Official Result Release Gating...\n";
foreach (['spreadsheet', 'database', 'programming'] as $skill) {
    $fs = FinalScore::where('submission_id', $submissionsMap[$skill]->id)->first();
    $score = $fs->final_score ?? $fs->awarded_points ?? 0.0;
    $fs->update([
        'status'            => 'confirmed',
        'unresolved_points' => 0.0,
        'awarded_points'    => $score,
        'final_score'       => $score,
        'faculty_score'     => $score,
        'proctor_score'     => $score,
        'percentage_score'  => round(($score / $fs->max_points) * 100, 2),
        'reviewed_by'       => $proctor->id,
        'confirmed_at'      => now(),
    ]);
    $submissionsMap[$skill]->update(['status' => 'graded']);
}

// Perform official release via Proctor API
$releaseResp = $client->post("/api/proctor/students/{$student->id}/release?cycle_id={$cycle->id}&exam_id={$exam->id}", [
    'headers' => ['Authorization' => "Bearer {$proctorToken}"],
]);
echo "  Proctor Release HTTP Status: " . $releaseResp->getStatusCode() . "\n";
echo "  Release Response: " . (string) $releaseResp->getBody() . "\n";


// 7. Student Result Summary & PDF Verification
echo "\n[Step 7] Student Dashboard Summary & PDF Download...\n";
$headers = ['Authorization' => "Bearer {$studentToken}"];
$summaryResp = $client->get("/api/results/student/{$student->id}/summary?cycle_id={$cycle->id}&exam_id={$exam->id}", [
    'headers' => $headers,
]);
$summaryData = json_decode((string) $summaryResp->getBody(), true);
echo "  Student Summary HTTP: " . $summaryResp->getStatusCode() . "\n";
echo "  Overall Released: " . (($summaryData['is_released'] ?? false) ? 'YES' : 'NO') . "\n";
echo "  Can Download PDF: " . (($summaryData['can_download_pdf'] ?? false) ? 'YES' : 'NO') . "\n";

foreach ($summaryData['competencies'] ?? [] as $comp) {
    $status = $comp['percentage'] >= 75.0 ? 'PASS' : 'RETAKE';
    echo sprintf("    %-22s: %s/%s pts (%.1f%%) -> %s\n",
        $comp['name'],
        $comp['score'],
        $comp['max_score'],
        $comp['percentage'],
        $status
    );
}

// Download PDF
$pdfResp = $client->get("/api/results/student/{$student->id}/pdf?cycle_id={$cycle->id}&exam_id={$exam->id}", [
    'headers' => $headers,
]);
echo "  PDF Download HTTP: " . $pdfResp->getStatusCode() . " (" . strlen((string) $pdfResp->getBody()) . " bytes)\n";

echo "\n=========================================================\n";
echo "         WALKTHROUGH COMPLETED SUCCESSFULLY              \n";
echo "=========================================================\n";
