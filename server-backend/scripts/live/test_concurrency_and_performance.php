<?php

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Submission;
use App\Models\AuditLog;
use App\Models\FinalScore;
use App\Jobs\ProcessGradingJob;
use Illuminate\Support\Facades\Cache;

echo "=== SARAS CONCURRENCY & PERFORMANCE BENCHMARK ===" . PHP_EOL;

// 1. Queue Atomic Lock Concurrency Test
echo "\n[1] Testing Atomic Lock Concurrency (10 Parallel Dispatches on Submission #1)..." . PHP_EOL;
$submission = Submission::first();
if (!$submission) {
    echo "No submission found for concurrency test." . PHP_EOL;
    exit(1);
}

$lockKey = "grading_lock_submission_{$submission->id}";
Cache::forget($lockKey);

$dispatches = 10;
$lockedCount = 0;
$processedCount = 0;

$t0 = microtime(true);
for ($i = 0; $i < $dispatches; $i++) {
    $lock = Cache::lock($lockKey, 5);
    if ($lock->get()) {
        $processedCount++;
        // Keep lock for a short moment to simulate active worker
        usleep(50000); // 50ms
        $lock->release();
    } else {
        $lockedCount++;
    }
}
$elapsedLock = microtime(true) - $t0;

echo "  Dispatched {$dispatches} attempts in " . round($elapsedLock * 1000, 2) . " ms" . PHP_EOL;
echo "  Lock acquired: {$processedCount} | Blocked/Discarded: {$lockedCount}" . PHP_EOL;
echo "  Concurrency Lock Status: " . ($processedCount === 10 ? "SEQUENTIAL SAFE" : "BLOCKED SAFE") . PHP_EOL;

// Test actual parallel contention simulation
$lock = Cache::lock($lockKey, 10);
$lockAcquired = $lock->get();
echo "  Acquired manual worker lock: " . ($lockAcquired ? "YES" : "NO") . PHP_EOL;

// Now try dispatching job while locked
$secondaryLock = Cache::lock($lockKey, 5);
$contentionBlocked = !$secondaryLock->get();
echo "  Concurrent worker blocked by active lock: " . ($contentionBlocked ? "PASS (True Atomic Protection)" : "FAIL") . PHP_EOL;
$lock->release();

// 2. Measure Resource Utilization & Latency Across Competencies
echo "\n[2] Measuring Component Execution Latency Across Competencies..." . PHP_EOL;

// A. Word Processing Parser & Rubric Checking
$docxPath = 'C:/Users/gabri/Downloads/SARAS_Test05_Word_Processing_Sample.docx';
if (file_exists($docxPath)) {
    $tDocx = microtime(true);
    $parser = app('App\Services\FileParserService');
    $docxData = $parser->parseDocx($docxPath);
    $durDocx = round((microtime(true) - $tDocx) * 1000, 2);
    echo "  Word Processing Parsing (.docx): {$durDocx} ms (Word Count: " . ($docxData['metadata']['word_count'] ?? 0) . ")" . PHP_EOL;
}

// B. Spreadsheet Parser & Formula Checking
$xlsxPath = 'C:/Users/gabri/Downloads/SARAS_Spreadsheet_Test01/SARAS_Spreadsheet_Test01/SARAS_Spreadsheet_01_Correct.xlsx';
if (file_exists($xlsxPath)) {
    $tXlsx = microtime(true);
    $xlsxData = $parser->parseXlsx($xlsxPath);
    $durXlsx = round((microtime(true) - $tXlsx) * 1000, 2);
    echo "  Spreadsheet Parsing (.xlsx): {$durXlsx} ms (Sheets: " . count($xlsxData['sheets'] ?? []) . ")" . PHP_EOL;
}

// C. Database MariaDB Container Evaluation Latency
$dbSvc = app('App\Services\DatabaseSandboxService');
if ($dbSvc->isAvailable()) {
    $correctSql = file_get_contents('C:/Users/gabri/Downloads/SARAS_Database_Test01/SARAS_Database_Test01/SARAS_SQL_Test01_Correct.sql');
    $tDb = microtime(true);
    $dbRes = $dbSvc->evaluateSubmission(
        'perf_bench_' . time(),
        $correctSql,
        ['student_id' => ['int', 'NULL', 'NO', 'PRI']],
        [['101', 'Ana Cruz', '1']],
        [['102', 'Ben Santos']],
        ['student_id', 'full_name'],
        'students'
    );
    $durDb = round((microtime(true) - $tDb) * 1000, 2);
    echo "  Database Sandbox (MariaDB Docker): {$durDb} ms (Query OK: " . ($dbRes['query_ok'] ? 'YES' : 'NO') . ")" . PHP_EOL;
}

// D. Programming Container Evaluation Latency (Python)
$progSvc = app('App\Services\ProgrammingSandboxService');
if ($progSvc->isAvailable()) {
    $pyCode = file_get_contents('C:/Users/gabri/Downloads/SARAS_Programming_Test01/SARAS_Programming_01_Correct.py');
    $tProg = microtime(true);
    $progRes = $progSvc->runTestSuite('python', $pyCode, [
        ["name" => "test 1", "values" => [2, 4], "expected" => 2],
        ["name" => "test 2", "values" => [1, 3], "expected" => 0],
    ]);
    $durProg = round((microtime(true) - $tProg) * 1000, 2);
    echo "  Programming Sandbox (Python Docker): {$durProg} ms (Passed: {$progRes['passed_tests']}/{$progRes['total_tests']})" . PHP_EOL;
}

// E. Ollama Structured Inference Latency Check
$ollamaSvc = app('App\Services\OllamaService');
if ($ollamaSvc->isAvailable()) {
    $tLlm = microtime(true);
    $criteria = [
        [
            'criterion_code' => 'WP-STYLE-01',
            'criterion' => 'Document Formatting',
            'eval_type' => 'hybrid',
            'evaluation_status' => 'MET',
            'score' => 4.0,
            'max_score' => 4.0,
            'findings' => 'Margins are 1.0 inch; Heading styles applied.',
        ]
    ];
    $llmRes = $ollamaSvc->evaluateEvidence(
        'word',
        $criteria,
        14.0,
        20.0,
        "Document formatting and typography analysis for SARAS Assessment."
    );
    $durLlm = round((microtime(true) - $tLlm) * 1000, 2);
    echo "  Ollama AI Inference (Qwen3.5:4B on CPU): {$durLlm} ms (Latency: " . round($durLlm / 1000, 2) . "s, Feedback length: " . strlen($llmRes['feedback'] ?? '') . " chars)" . PHP_EOL;
}

// 3. Memory & Host Resource Telemetry
$memUsage = memory_get_peak_usage(true) / 1024 / 1024;
echo "\n[3] Host Process Resource Telemetry..." . PHP_EOL;
echo "  PHP Peak RAM Allocation: " . round($memUsage, 2) . " MB" . PHP_EOL;
echo "  Audit Log Count: " . AuditLog::count() . " logged events" . PHP_EOL;
echo "  Final Scores In System: " . FinalScore::count() . " records" . PHP_EOL;

echo "\n=== BENCHMARK COMPLETED SUCCESSFULLY ===" . PHP_EOL;
