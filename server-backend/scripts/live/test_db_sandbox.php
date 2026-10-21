<?php

require __DIR__ . '/../../vendor/autoload.php';
$app = require_once __DIR__ . '/../../bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$svc = app('App\Services\DatabaseSandboxService');
echo "DatabaseSandboxService available: " . ($svc->isAvailable() ? "YES" : "NO") . PHP_EOL;

$correctSql = file_get_contents('C:/Users/gabri/Downloads/SARAS_Database_Test01/SARAS_Database_Test01/SARAS_SQL_Test01_Correct.sql');
$buggySql = file_get_contents('C:/Users/gabri/Downloads/SARAS_Database_Test01/SARAS_Database_Test01/SARAS_SQL_Test01_Buggy.sql');

$expectedSchema = [
    'student_id' => ['int', 'NULL', 'NO', 'PRI'],
    'full_name'  => ['varchar', '100', 'NO', ''],
    'year_level' => ['int', 'NULL', 'NO', ''],
];
$expectedRows = [
    ['101', 'Ana Cruz', '1'],
    ['102', 'Ben Santos', '2'],
    ['103', 'Cara Reyes', '2'],
    ['104', 'Dan Lim', '3'],
];
$expectedQuery = [
    ['102', 'Ben Santos'],
    ['103', 'Cara Reyes'],
];

echo "\n--- TESTING CORRECT SQL ---" . PHP_EOL;
$resCorrect = $svc->evaluateSubmission(
    'test_correct',
    $correctSql,
    $expectedSchema,
    $expectedRows,
    $expectedQuery,
    ['student_id', 'full_name'],
    'students'
);
echo "Table exists: " . ($resCorrect['table_exists'] ? "YES" : "NO") . PHP_EOL;
echo "Schema OK: " . ($resCorrect['schema_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Data OK: " . ($resCorrect['data_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Projection OK: " . ($resCorrect['projection_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Query OK: " . ($resCorrect['query_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Discrepancies: " . json_encode($resCorrect['schema_discrepancies']) . PHP_EOL;

echo "\n--- TESTING BUGGY SQL ---" . PHP_EOL;
$resBuggy = $svc->evaluateSubmission(
    'test_buggy',
    $buggySql,
    $expectedSchema,
    $expectedRows,
    $expectedQuery,
    ['student_id', 'full_name'],
    'students'
);
echo "Table exists: " . ($resBuggy['table_exists'] ? "YES" : "NO") . PHP_EOL;
echo "Schema OK: " . ($resBuggy['schema_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Data OK: " . ($resBuggy['data_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Projection OK: " . ($resBuggy['projection_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Query OK: " . ($resBuggy['query_ok'] ? "YES" : "NO") . PHP_EOL;
echo "Discrepancies: " . json_encode($resBuggy['schema_discrepancies']) . PHP_EOL;
