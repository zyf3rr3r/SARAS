<?php

/**
 * LIVE verification, not an automated test. Requires the Laravel server on 127.0.0.1:8000,
 * the local MariaDB, and results already released through the real workflow.
 *
 *   php scripts/live/verify_released_scores.php <python-with-pypdf> <output-dir>
 */

use App\Models\FinalScore;
use App\Models\Submission;
use GuzzleHttp\Client;

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$python = $argv[1] ?? 'python';
$outDir = rtrim($argv[2] ?? sys_get_temp_dir(), '\\/');
@mkdir($outDir, 0777, true);

$client = new Client([
    'base_uri'    => 'http://127.0.0.1:8000',
    'http_errors' => false,
    'headers'     => ['Accept' => 'application/json'],
    'timeout'     => 60,
]);

$fail = 0;
$check = function (string $label, bool $ok, string $detail = '') use (&$fail) {
    echo ($ok ? '  PASS ' : '  FAIL ') . $label . ($detail !== '' ? " ({$detail})" : '') . "\n";
    if (!$ok) {
        $fail++;
    }
};

$anchor = Submission::where('skill_area', 'word')
    ->whereHas('finalScore', fn ($q) => $q->where('is_released', true)->where('max_points', 20))
    ->latest('id')->firstOrFail();
$studentUser = App\Models\User::findOrFail($anchor->student_id);
$exam = App\Models\Exam::findOrFail($anchor->exam_id);
$cycleId = $exam->revalida_cycle_id;
echo "Scope: student #{$studentUser->id} ({$studentUser->student_id}), exam #{$exam->id}, cycle #{$cycleId}\n";

$login = function (string $identifier, string $password) use ($client) {
    $r = $client->post('/api/auth/login', ['json' => ['identifier' => $identifier, 'password' => $password]]);
    $body = json_decode((string) $r->getBody(), true);
    return $body['access_token'] ?? throw new RuntimeException("Login failed for {$identifier}: " . $r->getBody());
};
$studentToken = $login($studentUser->student_id, 'student12345');
$proctorToken = $login('live_proctor@saras.test', 'proctor12345');
$auth = fn (string $t) => ['Authorization' => "Bearer {$t}"];

echo "\n[1] Student summary API\n";
$resp = $client->get("/api/results/student/{$studentUser->id}/summary", [
    'headers' => $auth($studentToken), 'query' => ['cycle_id' => $cycleId, 'exam_id' => $exam->id],
]);
$summary = json_decode((string) $resp->getBody(), true);
file_put_contents("{$outDir}/summary.json", json_encode($summary, JSON_PRETTY_PRINT));
$check('HTTP 200 and released', $resp->getStatusCode() === 200 && ($summary['is_released'] ?? false) === true);
$by = [];
foreach ($summary['competencies'] ?? [] as $c) {
    $by[$c['key']] = $c;
    echo sprintf("    %-12s score=%s max=%s percentage=%s\n", $c['key'], $c['score'], $c['max_score'], $c['percentage'] ?? 'null');
}
$check('Word Processing 14/20 = 70%', ($by['word']['score'] ?? null) == 14 && ($by['word']['max_score'] ?? null) == 20 && ($by['word']['percentage'] ?? null) == 70);
$check('Spreadsheet 15/20 = 75%', ($by['spreadsheet']['score'] ?? null) == 15 && ($by['spreadsheet']['max_score'] ?? null) == 20 && ($by['spreadsheet']['percentage'] ?? null) == 75);

echo "\n[2] Stored FinalScore rows agree with the API\n";
foreach (['word', 'spreadsheet'] as $skill) {
    $sub = Submission::where('student_id', $studentUser->id)->where('exam_id', $exam->id)->where('skill_area', $skill)->first();
    $fs = FinalScore::where('submission_id', $sub->id)->first();
    $check("{$skill}: DB final={$fs->final_score} max={$fs->max_points} pct={$fs->percentage_score}",
        (float) $fs->final_score === (float) $by[$skill]['score']
        && (float) $fs->max_points === (float) $by[$skill]['max_score']
        && abs((float) $fs->percentage_score - (float) $by[$skill]['percentage']) < 0.01);
}

echo "\n[3] PASS/RETAKE at the 75% percentage threshold\n";
$classify = fn ($c) => $c['percentage'] >= 75.0 ? 'PASS' : 'RETAKE';
$check('Word Processing 70% classified RETAKE', $classify($by['word']) === 'RETAKE');
$check('Spreadsheet 75% classified PASS (boundary inclusive)', $classify($by['spreadsheet']) === 'PASS');

echo "\n[4] Released PDF text\n";
$pdfResp = $client->get("/api/results/student/{$studentUser->id}/pdf", [
    'headers' => $auth($studentToken), 'query' => ['cycle_id' => $cycleId, 'exam_id' => $exam->id],
]);
$pdfPath = "{$outDir}/individual_result.pdf";
file_put_contents($pdfPath, (string) $pdfResp->getBody());
$check('HTTP 200 application/pdf', $pdfResp->getStatusCode() === 200 && str_contains($pdfResp->getHeaderLine('content-type'), 'application/pdf'), strlen((string) $pdfResp->getBody()) . ' bytes');
$text = (string) shell_exec(escapeshellarg($python) . ' ' . escapeshellarg(__DIR__ . '/pdf_text.py') . ' ' . escapeshellarg($pdfPath) . ' 2>&1');
file_put_contents("{$outDir}/individual_result.txt", $text);
$flat = preg_replace('/\s+/', ' ', $text);
$check('PDF shows "14.0 / 20.0" and 70.0%', str_contains($flat, '14.0 / 20.0') && str_contains($flat, '70.0%'));
$check('PDF shows "15.0 / 20.0" and 75.0%', str_contains($flat, '15.0 / 20.0') && str_contains($flat, '75.0%'));
$check('PDF no longer shows "/ 100.0"', !str_contains($flat, '/ 100.0'));

echo "\n[5] Ranking API\n";
$rank = json_decode((string) $client->get("/api/analytics/exam/{$exam->id}/ranking", ['headers' => $auth($proctorToken)])->getBody(), true);
$row = collect($rank['ranking'] ?? [])->firstWhere('student_id', $studentUser->id);
echo '    ' . json_encode($row) . "\n";
$check('Overall average = (70 + 75) / 2 = 72.5', ($row['overall_average'] ?? null) == 72.5);

echo "\n[6] Proctor view of the same summary matches the student's\n";
$pSummary = json_decode((string) $client->get("/api/results/student/{$studentUser->id}/summary", [
    'headers' => $auth($proctorToken), 'query' => ['cycle_id' => $cycleId, 'exam_id' => $exam->id],
])->getBody(), true);
$check('Proctor sees identical competencies', ($pSummary['competencies'] ?? null) === ($summary['competencies'] ?? []));

echo "\n[7] Ollama feedback stored for the live submissions\n";
foreach (['word', 'spreadsheet'] as $skill) {
    $sub = Submission::where('student_id', $studentUser->id)->where('exam_id', $exam->id)->where('skill_area', $skill)->first();
    $ai = App\Models\AiAssessment::where('submission_id', $sub->id)->first();
    $check("{$skill}: AI status={$ai?->status} model={$ai?->model_used}", $ai && $ai->status === 'completed' && str_starts_with((string) $ai->model_used, 'qwen'));
}

echo $fail === 0 ? "\nLIVE SCORE VERIFICATION: ALL CHECKS PASSED\n" : "\nLIVE SCORE VERIFICATION: {$fail} CHECK(S) FAILED\n";
exit($fail === 0 ? 0 : 1);
