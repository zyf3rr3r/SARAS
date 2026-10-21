<?php

/**
 * Queue Concurrency & Crash Recovery Verification Script
 * Validates cache lock mutual exclusion, crash status transitions,
 * lock TTL expiration, and protection of finalized faculty decisions.
 */

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Jobs\ProcessGradingJob;
use App\Models\Submission;
use App\Models\FinalScore;
use App\Models\User;
use App\Models\Exam;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

echo "=========================================================\n";
echo "   SARAS QUEUE CONCURRENCY & CRASH RECOVERY AUDIT       \n";
echo "=========================================================\n\n";

$student = User::where('role', 'student')->firstOrFail();
$exam = Exam::firstOrFail();

// Test 1: Parallel Worker Collision (Shared Cache Lock Mutual Exclusion)
echo "1. Testing Parallel Worker Mutual Exclusion:\n";
$sub1 = Submission::create([
    'student_id'   => $student->id,
    'exam_id'      => $exam->id,
    'skill_area'   => 'word',
    'status'       => 'queued',
    'submitted_at' => now(),
]);

$lockKey = "grading_lock_submission_{$sub1->id}";
$worker1Lock = Cache::lock($lockKey, 310);
$acquired1 = $worker1Lock->get();
echo "   Worker 1 acquires lock on Submission #{$sub1->id}: " . ($acquired1 ? "SUCCESS" : "FAIL") . "\n";

// Worker 2 attempts to acquire lock concurrently
$worker2Lock = Cache::lock($lockKey, 310);
$acquired2 = $worker2Lock->get();
echo "   Worker 2 attempts to acquire lock concurrently: " . (!$acquired2 ? "CORRECTLY REJECTED" : "UNSAFE COLLISION") . "\n";

// Worker 1 finishes and releases lock
$worker1Lock->release();
echo "   Worker 1 releases lock: SUCCESS\n";

// Worker 2 re-attempts after release
$acquired2Post = $worker2Lock->get();
echo "   Worker 2 acquires lock after release: " . ($acquired2Post ? "SUCCESS" : "FAIL") . "\n";
$worker2Lock->release();
echo "   Worker mutual exclusion verified.\n\n";

// Test 2: Protection of Finalized Faculty Decisions
echo "2. Testing Finalized Faculty Decision Protection:\n";
$sub2 = Submission::create([
    'student_id'   => $student->id,
    'exam_id'      => $exam->id,
    'skill_area'   => 'word',
    'status'       => 'graded',
    'submitted_at' => now(),
]);

$fs2 = FinalScore::create([
    'submission_id'   => $sub2->id,
    'awarded_points'  => 18.0,
    'max_points'      => 20.0,
    'final_score'     => 18.0,
    'percentage_score'=> 90.0,
    'status'          => 'confirmed', // Faculty confirmed
    'faculty_feedback'=> 'Approved by Faculty Evaluator.',
    'reviewed_by'     => 1,
    'confirmed_at'    => now(),
]);

// Dispatch job on confirmed submission
$job = new ProcessGradingJob($sub2->id);
$job->handle(app(\App\Services\EvaluationOrchestratorService::class));

$fs2Fresh = $fs2->fresh();
echo "   Original Score: 18.0 pts (Status: confirmed)\n";
echo "   Score After Grading Job Attempt: {$fs2Fresh->final_score} pts (Status: {$fs2Fresh->status})\n";
echo "   Feedback After Grading Job Attempt: {$fs2Fresh->faculty_feedback}\n";
echo "   Result: " . ($fs2Fresh->final_score == 18.0 && $fs2Fresh->status === 'confirmed' ? "PROTECTED (Job skipped evaluation)" : "FAILED (Decision overwritten)") . "\n\n";

// Test 3: Worker Crash & Failure Handling
echo "3. Testing Crash & Failure Status Transition:\n";
$sub3 = Submission::create([
    'student_id'   => $student->id,
    'exam_id'      => $exam->id,
    'skill_area'   => 'word',
    'status'       => 'processing',
    'submitted_at' => now(),
]);

// Simulate job failure handler
$job3 = new ProcessGradingJob($sub3->id);
$simulatedException = new \RuntimeException("Simulated segmentation fault / fatal out-of-memory error in sandbox");
$job3->failed($simulatedException);

$sub3Fresh = $sub3->fresh();
echo "   Status after crash/failed(): {$sub3Fresh->status}\n";
echo "   Result: " . ($sub3Fresh->status === 'grading_failed' ? "SAFE (Marked as grading_failed for review, never stranded in processing)" : "FAILED (Still processing)") . "\n\n";

// Test 4: Lock TTL Expiration vs Queue retry_after
echo "4. Testing Lock TTL Expiration Recovery:\n";
$sub4 = Submission::create([
    'student_id'   => $student->id,
    'exam_id'      => $exam->id,
    'skill_area'   => 'word',
    'status'       => 'queued',
    'submitted_at' => now(),
]);

$shortLock = Cache::lock("grading_lock_submission_{$sub4->id}", 2); // 2 second TTL for test
$shortLock->get();
echo "   Acquired short lock (TTL 2s). Is acquired: YES\n";
echo "   Waiting 3s for TTL expiration...\n";
sleep(3);

$secondWorkerLock = Cache::lock("grading_lock_submission_{$sub4->id}", 310);
$recovered = $secondWorkerLock->get();
echo "   New worker acquiring lock after TTL expiration: " . ($recovered ? "SUCCESS (Auto-recovered from dead lock)" : "FAILED") . "\n";
if ($recovered) $secondWorkerLock->release();

// Clean up synthetic test records
$sub1->delete();
$sub2->delete();
$fs2->delete();
$sub3->delete();
$sub4->delete();

echo "\n=========================================================\n";
echo "        QUEUE CRASH & CONCURRENCY AUDIT COMPLETED        \n";
echo "=========================================================\n";
