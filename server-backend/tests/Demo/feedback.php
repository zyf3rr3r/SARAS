<?php

use App\Models\Submission;
use App\Services\EvaluationOrchestratorService;

if (PHP_SAPI !== 'cli' || !isset($app, $host, $id) || $host !== "saras-demo-$id-sql"
    || Submission::count() !== 8 || Submission::where('status', 'queued')->count() !== 8) {
    throw new RuntimeException('Expected eight fresh practice uploads.');
}

$engine = app(EvaluationOrchestratorService::class);
$readMarks = static fn (Submission $s) => $s->criterionScores()->orderBy('criterion_code')
    ->pluck('awarded_points', 'criterion_code')->all();

foreach (Submission::with('student')->orderBy('id')->get() as $item) {
    $engine->runDeterministicChecks($item);
    $marks = $readMarks($item);
    $points = $item->finalScore()->sole()->awarded_points;
    for ($pass = 1; $pass <= 3; ++$pass) {
        $ai = $engine->runAiAssessment($item->fresh());
        $attempt = $ai->attempts()->where('attempt_number', $pass)->sole();
        if ($readMarks($item) !== $marks || $item->finalScore()->sole()->awarded_points !== $points) {
            throw new RuntimeException('Feedback changed the scored criteria.');
        }
        echo json_encode([
            'skill' => $item->skill_area, 'complete' => $item->student->student_id === '2026-00001',
            'marks' => $marks, 'total' => $points, 'pass' => $pass, 'status' => $ai->status,
            'model' => $ai->model_used, 'digest' => $ai->model_digest, 'quantization' => $attempt->quantization,
            'input' => $attempt->input_sha256, 'response' => $attempt->response_sha256,
            'duration' => $attempt->duration_ms, 'feedback' => $ai->feedback,
            'justification' => $ai->justification, 'error' => $ai->error_message,
        ], JSON_THROW_ON_ERROR) . PHP_EOL;
        flush();
    }
}
