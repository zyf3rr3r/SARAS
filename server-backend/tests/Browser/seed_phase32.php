<?php

use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use App\Models\SubmissionFile;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$database = (string) config('database.connections.sqlite.database');
if (!$app->environment('testing') || DB::connection()->getDriverName() !== 'sqlite'
    || !preg_match('/phase32-browser-[a-f0-9]{32}\.sqlite$/D', $database)
    || !is_file($database) || filesize($database) !== 0) {
    throw new RuntimeException('Use a new dedicated Phase 3.2 browser SQLite file.');
}

Artisan::call('migrate', ['--force' => true]);
$accounts = [];
foreach (['student', 'proctor', 'admin', 'dean'] as $role) {
    $accounts[$role] = User::create([
        'name' => 'Browser Fixture ' . ucfirst($role),
        'email' => "{$role}@phase32.example.test",
        'role' => $role,
        'password' => Hash::make((string) getenv('SARAS_BROWSER_PASSWORD')),
        'student_id' => $role === 'student' ? 'BROWSER-FIXTURE-32' : null,
    ]);
}
$resetUser = User::create([
    'name' => 'Browser Reset Fixture', 'email' => 'reset@phase32.example.test',
    'role' => 'proctor', 'password' => Hash::make((string) getenv('SARAS_BROWSER_PASSWORD')),
]);
$token = (string) getenv('SARAS_BROWSER_RESET_TOKEN');
if (!preg_match('/^[0-9a-f]{64}$/D', $token)) {
    throw new RuntimeException('Generate a token for the simultaneous reset fixture.');
}
Cache::put('pwd_reset_sha256_' . hash('sha256', $token), [
    'user_id' => $resetUser->id,
    'issued_at' => now()->timestamp,
], now()->addHour());
$cycle = RevalidaCycle::create(['school_year_label' => 'Browser fixture cycle', 'status' => 'active', 'is_active' => true]);
$exam = Exam::create([
    'name' => 'Browser fixture exam', 'code' => 'BROWSER-FIXTURE-32', 'status' => 'active',
    'deadline' => now()->addHour(), 'revalida_cycle_id' => $cycle->id,
]);
$room = Room::create(['name' => 'Browser fixture lab', 'capacity' => 10]);
ExamSkill::create(['exam_id' => $exam->id, 'skill_type' => 'programming', 'programming_language' => 'python', 'enabled' => true]);
RoomAssignment::create([
    'exam_id' => $exam->id, 'room_id' => $room->id, 'student_id' => $accounts['student']->student_id,
    'student_name' => $accounts['student']->name, 'student_user_id' => $accounts['student']->id,
    'proctor_user_id' => $accounts['proctor']->id, 'seat_number' => 'FIXTURE-1',
]);
StudentRevalidaAssignment::create([
    'student_id' => $accounts['student']->id, 'revalida_cycle_id' => $cycle->id, 'status' => 'assigned',
]);
$rubric = Rubric::create([
    'exam_id' => $exam->id, 'name' => 'Browser review fixture', 'created_by' => $accounts['proctor']->id,
    'status' => 'approved', 'version' => 1, 'approved_by' => $accounts['proctor']->id, 'approved_at' => now(),
]);
$criterion = $rubric->criteria()->create([
    'skill_type' => 'programming', 'criteria' => 'Synthetic review criterion',
    'max_points' => 10, 'weight' => 100, 'eval_type' => 'manual',
]);
$submission = Submission::create([
    'exam_id' => $exam->id, 'student_id' => $accounts['student']->id, 'skill_area' => 'programming',
    'status' => 'flagged', 'rubric_id' => $rubric->id, 'rubric_version' => 1, 'submitted_at' => now(),
]);
SubmissionFile::create([
    'submission_id' => $submission->id, 'file_path' => 'submissions/browser-placeholder.py',
    'original_name' => 'browser-placeholder.py', 'file_type' => 'py', 'file_size' => 24,
]);
SubmissionCriterionScore::create([
    'submission_id' => $submission->id, 'rubric_id' => $rubric->id, 'rubric_version' => 1,
    'rubric_criterion_id' => $criterion->id, 'criterion_name' => $criterion->criteria,
    'category' => 'Programming', 'max_points' => 10,
]);
echo $submission->id;
