<?php

use App\Models\Department;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\Program;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Models\UserAccessScope;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$database = (string) config('database.connections.sqlite.database');
if (!$app->environment('testing') || DB::connection()->getDriverName() !== 'sqlite'
    || !preg_match('/phase33-browser-[a-f0-9]{32}\.sqlite$/D', $database)
    || !is_file($database) || filesize($database) !== 0) {
    throw new RuntimeException('Use a new dedicated Phase 3.3 browser SQLite file.');
}

Artisan::call('migrate', ['--force' => true]);

$password = (string) getenv('SARAS_BROWSER_PASSWORD');
$ccis = Department::create(['code' => 'CCIS', 'name' => 'College of Computing', 'is_active' => true]);
$cba = Department::create(['code' => 'CBA', 'name' => 'College of Business', 'is_active' => true]);
$bsit = Program::create(['department_id' => $ccis->id, 'code' => 'BSIT', 'name' => 'BS Information Technology', 'is_active' => true]);
$bsba = Program::create(['department_id' => $cba->id, 'code' => 'BSBA', 'name' => 'BS Business Admin', 'is_active' => true]);

$admin = User::create([
    'name' => 'Browser P33 Admin', 'email' => 'admin@phase33.example.test',
    'role' => 'admin', 'password' => Hash::make($password),
]);
$proctor = User::create([
    'name' => 'Browser P33 Proctor', 'email' => 'proctor@phase33.example.test',
    'role' => 'proctor', 'department_id' => $ccis->id, 'program_id' => $bsit->id,
    'password' => Hash::make($password),
]);
$chair = User::create([
    'name' => 'Browser P33 Program Chair', 'email' => 'chair@phase33.example.test',
    'role' => 'program_chair', 'department_id' => $ccis->id, 'program_id' => $bsit->id,
    'password' => Hash::make($password),
]);
$dean = User::create([
    'name' => 'Browser P33 Dean', 'email' => 'dean@phase33.example.test',
    'role' => 'dean', 'department_id' => $ccis->id,
    'password' => Hash::make($password),
]);
$student = User::create([
    'name' => 'Browser P33 Student', 'email' => 'student@phase33.example.test',
    'role' => 'student', 'student_id' => 'BROWSER-P33-01',
    'department_id' => $ccis->id, 'program_id' => $bsit->id,
    'password' => Hash::make($password),
]);
$studentRace = User::create([
    'name' => 'Browser P33 Race Student', 'email' => 'student-race@phase33.example.test',
    'role' => 'student', 'student_id' => 'BROWSER-P33-02',
    'department_id' => $ccis->id, 'program_id' => $bsit->id,
    'password' => Hash::make($password),
]);

// Program Chair has read-only oversight (no score modification/validation/release permissions)
UserAccessScope::create([
    'user_id' => $chair->id, 'department_id' => $ccis->id, 'program_id' => $bsit->id,
    'scope_role' => 'oversight',
]);
// Dean has explicit scoped validation/modification flags for the two-evaluator concurrency test
UserAccessScope::create([
    'user_id' => $dean->id, 'department_id' => $ccis->id, 'scope_role' => 'oversight',
    'can_validate_scores' => true, 'can_modify_scores' => true,
]);

$cycle = RevalidaCycle::create(['school_year_label' => 'SY 2026-2027 P33', 'status' => 'active', 'is_active' => true]);
$exam = Exam::create([
    'revalida_cycle_id' => $cycle->id, 'department_id' => $ccis->id, 'program_id' => $bsit->id,
    'name' => 'P33 Browser Word Exam', 'code' => 'P33-WORD', 'status' => 'active',
    'deadline' => now()->addHour(), 'created_by' => $admin->id,
]);
$otherExam = Exam::create([
    'revalida_cycle_id' => $cycle->id, 'department_id' => $cba->id, 'program_id' => $bsba->id,
    'name' => 'CBA Confidential Exam', 'code' => 'CBA-CONF', 'status' => 'active',
    'deadline' => now()->addHour(), 'created_by' => $admin->id,
]);

ExamSkill::create(['exam_id' => $exam->id, 'skill_type' => 'word', 'enabled' => true]);
ExamSkill::create(['exam_id' => $otherExam->id, 'skill_type' => 'word', 'enabled' => true]);

$room = Room::create(['name' => 'P33 Browser Lab', 'capacity' => 20]);
foreach ([$student, $studentRace] as $idx => $stu) {
    RoomAssignment::create([
        'exam_id' => $exam->id, 'room_id' => $room->id, 'student_id' => $stu->student_id,
        'student_name' => $stu->name, 'student_user_id' => $stu->id,
        'proctor_user_id' => $proctor->id, 'seat_number' => 'PC-' . ($idx + 1),
    ]);
    StudentRevalidaAssignment::create([
        'student_id' => $stu->id, 'revalida_cycle_id' => $cycle->id, 'status' => 'assigned', 'assigned_by' => $admin->id,
    ]);
}

$rubric = Rubric::create([
    'exam_id' => $exam->id, 'name' => 'P33 Word Rubric', 'created_by' => $proctor->id,
    'status' => 'approved', 'version' => 1, 'approved_by' => $proctor->id, 'approved_at' => now(),
]);
$criterion = RubricCriterion::create([
    'rubric_id' => $rubric->id, 'criterion_code' => 'WP-01', 'skill_type' => 'word',
    'criteria' => 'Document Title', 'max_points' => 10, 'weight' => 100,
    'eval_type' => 'deterministic', 'sort_order' => 1,
    'rule_config' => ['check' => 'document_title', 'require_title' => true],
]);

// Seed one flagged submission for the two-evaluator simultaneous edit test
$raceSub = Submission::create([
    'exam_id' => $exam->id, 'student_id' => $studentRace->id, 'skill_area' => 'word',
    'status' => 'flagged', 'rubric_id' => $rubric->id, 'rubric_version' => 1, 'submitted_at' => now(),
]);
SubmissionFile::create([
    'submission_id' => $raceSub->id, 'file_path' => 'submissions/race-placeholder.docx',
    'original_name' => 'race-placeholder.docx', 'file_type' => 'docx', 'file_size' => 100,
]);
SubmissionCriterionScore::create([
    'submission_id' => $raceSub->id, 'rubric_id' => $rubric->id, 'rubric_version' => 1,
    'rubric_criterion_id' => $criterion->id, 'criterion_name' => $criterion->criteria,
    'category' => 'Word Processing', 'max_points' => 10,
]);

echo json_encode([
    'cycle_id'        => $cycle->id,
    'exam_id'         => $exam->id,
    'student_id'      => $student->id,
    'race_submission' => $raceSub->id,
    'criterion_id'    => $criterion->id,
]);
