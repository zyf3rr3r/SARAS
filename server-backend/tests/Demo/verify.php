<?php

use App\Models\Submission;
use App\Models\User;

$student = User::where('student_id', '2026-00005')->sole();
$pending = ['word' => 5, 'spreadsheet' => 5, 'database' => 5, 'programming' => 3];
$deadline = time() + 1200;
$failed = false;
while ($pending && time() < $deadline) {
    $submissions = Submission::with(['deterministicChecks', 'aiAssessment', 'finalScore'])
        ->where('student_id', $student->id)->whereIn('skill_area', array_keys($pending))->get();
    foreach ($submissions as $submission) {
        if ($submission->status === 'queued') {
            continue;
        }
        $skill = $submission->skill_area;
        $checks = $submission->deterministicChecks;
        $ai = $submission->aiAssessment;
        $score = $submission->finalScore;
        $ok = $checks->count() === $pending[$skill]
            && $checks->every(fn ($check) => $check->evaluation_status === 'MET')
            && (float) $score?->awarded_points === 20.0 && (float) $score?->max_points === 20.0
            && $ai?->status === 'completed' && $ai->model_digest === getenv('OLLAMA_MODEL_DIGEST')
            && !empty($ai->provenance['response_sha256']);
        $cases = null;
        if ($skill === 'programming') {
            $suite = $checks->firstWhere('criterion_code', 'PROG-03');
            $details = $suite?->details;
            if (is_string($details)) {
                $details = json_decode($details, true, 512, JSON_THROW_ON_ERROR);
            }
            $cases = $details['passed_tests'] ?? 0;
            $ok = $ok && $cases === 6 && ($details['total_tests'] ?? 0) === 6;
        }
        echo json_encode([
            'skill' => $skill, 'ok' => $ok, 'status' => $submission->status,
            'points' => $score?->awarded_points, 'maximum' => $score?->max_points,
            'criteria' => $checks->pluck('evaluation_status', 'criterion_code'),
            'passed_tests' => $cases,
            'ai' => $ai?->status, 'model' => $ai?->model_used, 'error' => $ai?->error_message,
        ], JSON_THROW_ON_ERROR) . PHP_EOL;
        $failed = $failed || !$ok;
        unset($pending[$skill]);
    }
    if ($pending) {
        sleep(2);
    }
}
exit($pending || $failed ? 1 : 0);
