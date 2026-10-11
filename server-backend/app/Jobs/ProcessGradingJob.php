<?php

namespace App\Jobs;

use App\Events\GradingStatusUpdated;
use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Services\FileParserService;
use App\Services\Judge0Service;
use App\Services\OllamaService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class ProcessGradingJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 300;

    public function __construct(public readonly int $submissionId) {}

    public function handle(
        OllamaService     $ollama,
        Judge0Service     $judge0,
        FileParserService $parser,
    ): void {
        $submission = Submission::with('files', 'exam')->findOrFail($this->submissionId);

        // ── Step 1: Deterministic Checks ──────────────────────────────────────
        $submission->update(['status' => 'checking']);
        $this->broadcastStatus($submission);
        DeterministicCheck::where('submission_id', $this->submissionId)->delete();

        $criteria = $this->getRubricCriteria($submission);

        foreach ($submission->files as $file) {
            $fullPath = Storage::disk('local')->path($file->file_path);
            if (!file_exists($fullPath)) {
                $fullPath = storage_path('app/' . $file->file_path);
            }

            match ($submission->skill_area) {
                'word'        => $this->runWordChecks($fullPath, $submission->id, $parser, $criteria),
                'spreadsheet' => $this->runSpreadsheetChecks($fullPath, $submission->id, $parser, $criteria),
                'programming' => $this->runProgrammingChecks($fullPath, $submission->id, $parser, $judge0, $criteria),
                'database'    => $this->runDatabaseChecks($fullPath, $submission->id, $parser, $criteria),
                default       => [],
            };
        }

        $submission->update(['status' => 'checked']);
        $this->broadcastStatus($submission);

        // ── Step 2: AI Assessment ─────────────────────────────────────────────
        $submission->load('deterministicChecks');
        $submission->update(['status' => 'ai_grading']);
        $this->broadcastStatus($submission);

        $modelMap = [
            'word'        => 'llama3.1',
            'spreadsheet' => 'qwen3',
            'programming' => 'qwen2.5-coder',
            'database'    => 'qwen2.5-coder',
        ];
        $model = $modelMap[$submission->skill_area] ?? 'llama3.1';

        $fileContent = '';
        foreach ($submission->files as $file) {
            try {
                $fullPath = Storage::disk('local')->path($file->file_path);
                if (!file_exists($fullPath)) {
                    $fullPath = storage_path('app/' . $file->file_path);
                }
                $parsed = $parser->parseFile($fullPath, $submission->skill_area);
                $fileContent .= ($parsed['content'] ?? '') . "\n";
            } catch (\Exception $e) {
                Log::warning("ProcessGradingJob: file parse for AI failed: " . $e->getMessage());
            }
        }

        $checkSummary = $submission->deterministicChecks->map(function ($c) {
            $details = json_decode($c->details, true);
            $msg = $details['message'] ?? $c->check_type;
            return "[{$c->check_type}]: " . strtoupper($c->status) . " - " . $msg;
        })->implode("\n");

        if ($ollama->isAvailable()) {
            try {
                $result     = $ollama->assess($submission->skill_area, $fileContent, $checkSummary, $model);
                $score      = $result['score'] ?? 70;
                $feedback   = $result['feedback'] ?? 'Assessment completed.';
                $confidence = $result['confidence'] ?? 80;
            } catch (\Exception $e) {
                Log::error("ProcessGradingJob: Ollama failed: " . $e->getMessage());
                [$score, $feedback, $confidence] = $this->heuristicScore($submission);
            }
        } else {
            [$score, $feedback, $confidence] = $this->heuristicScore($submission);
        }

        AiAssessment::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'model_used'   => $model,
                'score'        => $score,
                'confidence'   => $confidence,
                'feedback'     => $feedback,
                'assessed_at'  => now(),
            ]
        );

        FinalScore::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'ai_score'     => $score,
                'final_score'  => $score,
                'status'       => 'provisional',
            ]
        );

        $submission->update(['status' => 'provisional']);
        $this->broadcastStatus($submission);

        AuditLog::create([
            'user_id'       => $submission->student_id,
            'action'        => 'grading_completed',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
            'details'       => json_encode(['score' => $score, 'confidence' => $confidence]),
        ]);
    }

    private function broadcastStatus(Submission $submission): void
    {
        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug("ProcessGradingJob: Broadcast skipped: " . $e->getMessage());
        }
    }

    public function failed(\Throwable $exception): void
    {
        Log::error("ProcessGradingJob failed for submission {$this->submissionId}: " . $exception->getMessage());
        $failed = Submission::find($this->submissionId);
        $failed?->update(['status' => 'grading_failed']);
        if ($failed) {
            $this->broadcastStatus($failed);
        }
    }

    // ── Word Checks ───────────────────────────────────────────────────────────

    private function runWordChecks(string $filePath, int $subId, FileParserService $parser, $criteria): void
    {
        $parsed = [];
        try {
            $parsed = $parser->parseDocx($filePath);
        } catch (\Exception $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $minWords = $ruleConfig['min_words'] ?? 100;
        $minParagraphs = $ruleConfig['min_paragraphs'] ?? 3;
        $requiredHeadings = $ruleConfig['required_headings'] ?? [];

        $foundHeadings = collect($parsed['headings'] ?? [])->pluck('text')->map('strtolower')->toArray();
        $missingHeadings = [];
        if (!empty($requiredHeadings)) {
            foreach ($requiredHeadings as $reqH) {
                $matched = false;
                foreach ($foundHeadings as $fh) {
                    if (str_contains($fh, strtolower(trim($reqH)))) {
                        $matched = true;
                        break;
                    }
                }
                if (!$matched) $missingHeadings[] = $reqH;
            }
            $headingPassed = empty($missingHeadings);
            $headingMsg = $headingPassed
                ? 'All required headings (' . implode(', ', $requiredHeadings) . ') verified'
                : 'Missing required headings: ' . implode(', ', $missingHeadings);
        } else {
            $headingPassed = !empty($parsed['headings'] ?? []);
            $headingMsg = $headingPassed ? 'Heading structure verified' : 'No document headings detected';
        }

        $wordCount = $parsed['word_count'] ?? 0;
        $wordPassed = $wordCount >= $minWords;
        $wordMsg = "Word count: {$wordCount} (Required: {$minWords}+)";

        $paraCount = $parsed['paragraph_count'] ?? 0;
        $paraPassed = $paraCount >= $minParagraphs;
        $paraMsg = "Paragraph count: {$paraCount} (Required: {$minParagraphs}+)";

        $contentLen = strlen($parsed['content'] ?? '');
        $contentPassed = $contentLen > 200;
        $contentMsg = $contentPassed ? "Document content body verified ({$contentLen} chars)" : "Document content body too short";

        $this->storeChecks($subId, [
            'document_structure'   => [$headingPassed, $headingMsg, ['found' => $parsed['headings'] ?? [], 'missing' => $missingHeadings]],
            'word_count'           => [$wordPassed, $wordMsg, ['word_count' => $wordCount, 'required' => $minWords]],
            'paragraph_count'      => [$paraPassed, $paraMsg, ['paragraph_count' => $paraCount, 'required' => $minParagraphs]],
            'content_requirements' => [$contentPassed, $contentMsg, ['content_length' => $contentLen]],
        ]);
    }

    // ── Spreadsheet Checks ────────────────────────────────────────────────────

    private function runSpreadsheetChecks(string $filePath, int $subId, FileParserService $parser, $criteria): void
    {
        $parsed = [];
        try {
            $parsed = $parser->parseXlsx($filePath);
        } catch (\Exception $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $requiredFormulas = $ruleConfig['required_formulas'] ?? [];
        $minRows = $ruleConfig['min_rows'] ?? 5;
        $requireChart = $ruleConfig['require_chart'] ?? false;

        $usedFormulas = $parsed['formula_names'] ?? [];
        $missingFormulas = [];

        if (!empty($requiredFormulas)) {
            foreach ($requiredFormulas as $rf) {
                $rfUpper = strtoupper(trim($rf));
                if (!in_array($rfUpper, $usedFormulas)) {
                    $missingFormulas[] = $rfUpper;
                }
            }
            $formulaPassed = empty($missingFormulas);
            $formulaMsg = $formulaPassed
                ? 'All required formulas (' . implode(', ', $requiredFormulas) . ') verified'
                : 'Missing required formulas: ' . implode(', ', $missingFormulas);
        } else {
            $formulaCount = $parsed['formula_count'] ?? 0;
            $formulaPassed = $formulaCount > 0;
            $formulaMsg = $formulaPassed ? "Formulas detected ({$formulaCount} total)" : "No spreadsheet formulas detected";
        }

        $sheetCount = $parsed['sheet_count'] ?? 0;
        $sheetPassed = $sheetCount >= 1;
        $sheetMsg = "Worksheets verified ({$sheetCount} sheet(s))";

        $rowCount = $parsed['sheets'][0]['max_row'] ?? ($parsed['total_cells'] ?? 0);
        $rowPassed = $rowCount >= $minRows;
        $rowMsg = "Data rows populated ({$rowCount} rows, required: {$minRows}+)";

        $hasCharts = $parsed['has_charts'] ?? false;
        $chartPassed = $requireChart ? $hasCharts : true;
        $chartMsg = $hasCharts ? 'Embedded charts/visualizations verified' : ($requireChart ? 'Required chart not found' : 'Chart check skipped');

        $this->storeChecks($subId, [
            'formula_presence' => [$formulaPassed, $formulaMsg, ['used' => $usedFormulas, 'missing' => $missingFormulas, 'total_formulas' => $parsed['formula_count'] ?? 0]],
            'sheet_structure'  => [$sheetPassed, $sheetMsg, ['sheet_count' => $sheetCount]],
            'data_rows'        => [$rowPassed, $rowMsg, ['row_count' => $rowCount, 'min_required' => $minRows]],
            'chart_presence'   => [$chartPassed, $chartMsg, ['has_charts' => $hasCharts]],
        ]);
    }

    // ── Programming Checks ────────────────────────────────────────────────────

    private function runProgrammingChecks(string $filePath, int $subId, FileParserService $parser, Judge0Service $judge0, $criteria): void
    {
        $parsed = [];
        try {
            $parsed = $parser->parseCode($filePath);
        } catch (\Exception $e) {
            Log::warning($e->getMessage());
        }

        $sourceCode = $parsed['content'] ?? '';
        $language = $parsed['language'] ?? 'python';

        $testCases = [];
        foreach ($criteria as $criterion) {
            if ($criterion->testCases && $criterion->testCases->isNotEmpty()) {
                foreach ($criterion->testCases as $tc) {
                    $testCases[] = $tc->toArray();
                }
            }
        }

        $syn = $judge0->validateSyntax($sourceCode, $language);
        $syntaxPassed = $syn['passed'] ?? false;
        $syntaxMsg = $syn['message'] ?? 'Syntax validated';

        $testSuite = $judge0->runTestCases($sourceCode, $language, $testCases);
        $execPassed = $testSuite['pass_rate'] >= 75.0 || ($testSuite['passed_tests'] > 0);
        $execMsg = "Test Cases: {$testSuite['passed_tests']}/{$testSuite['total_tests']} passed ({$testSuite['pass_rate']}%)";

        $fnCount = $parsed['function_count'] ?? 0;
        $classCount = $parsed['class_count'] ?? 0;
        $structPassed = ($fnCount > 0 || $classCount > 0);
        $structMsg = "Modular structure: {$fnCount} functions, {$classCount} classes detected";

        $importCount = $parsed['import_count'] ?? 0;
        $importPassed = $importCount > 0 || strlen($sourceCode) > 50;
        $importMsg = "Imports/Libraries: {$importCount} import statements verified";

        $this->storeChecks($subId, [
            'syntax_validation' => [$syntaxPassed, $syntaxMsg, ['details' => $syn]],
            'test_suite'        => [$execPassed, $execMsg, $testSuite],
            'code_structure'    => [$structPassed, $structMsg, ['functions' => $parsed['functions_found'] ?? [], 'classes' => $parsed['classes_found'] ?? []]],
            'required_imports'  => [$importPassed, $importMsg, ['import_count' => $importCount]],
        ]);
    }

    // ── Database Checks ───────────────────────────────────────────────────────

    private function runDatabaseChecks(string $filePath, int $subId, FileParserService $parser, $criteria): void
    {
        $parsed = [];
        try {
            $parsed = $parser->parseSql($filePath);
        } catch (\Exception $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $requiredTables = $ruleConfig['required_tables'] ?? [];
        $requireForeignKeys = $ruleConfig['require_foreign_keys'] ?? false;
        $requiredQueries = $ruleConfig['required_queries'] ?? [];

        $createdTables = $parsed['tables_created'] ?? [];
        $missingTables = [];
        if (!empty($requiredTables)) {
            foreach ($requiredTables as $rt) {
                if (!in_array(strtolower(trim($rt)), $createdTables)) {
                    $missingTables[] = $rt;
                }
            }
            $tablePassed = empty($missingTables);
            $tableMsg = $tablePassed
                ? 'All required tables (' . implode(', ', $requiredTables) . ') created'
                : 'Missing required tables: ' . implode(', ', $missingTables);
        } else {
            $tablePassed = ($parsed['create_count'] ?? 0) > 0 || count($createdTables) > 0;
            $tableMsg = $tablePassed
                ? 'Table definitions detected (' . count($createdTables) . ' created)'
                : 'No CREATE TABLE statements found';
        }

        $foreignKeys = $parsed['foreign_keys'] ?? [];
        $fkPassed = $requireForeignKeys ? !empty($foreignKeys) : true;
        $fkMsg = !empty($foreignKeys)
            ? 'Relational constraints / foreign keys verified (' . count($foreignKeys) . ' found)'
            : ($requireForeignKeys ? 'Missing required FOREIGN KEY constraints' : 'Relational constraints check passed');

        $typesFound = $parsed['query_types'] ?? [];
        $syntaxPassed = $parsed['valid_syntax'] ?? false;
        $syntaxMsg = $syntaxPassed ? "SQL syntax valid ({$parsed['statement_count']} statements)" : "SQL syntax error or empty queries";

        $selectCount = $parsed['select_count'] ?? 0;
        $selectPassed = $selectCount > 0 || in_array('SELECT', $typesFound);
        $selectMsg = $selectPassed ? "SELECT queries verified ({$selectCount} found)" : "No SELECT data retrieval queries found";

        // Required Queries / DML (rule_config: required_queries)
        $clausesFound = $parsed['clauses_found'] ?? [];
        $missingQueries = [];
        if (!empty($requiredQueries)) {
            $sqlHaystack = strtoupper(implode("\n", $parsed['queries'] ?? []));
            foreach ($requiredQueries as $rq) {
                $token = strtoupper(trim((string) $rq));
                if ($token === '') {
                    continue;
                }
                $inTypes = in_array($token, $typesFound, true);
                $inClauses = in_array(str_replace(' ', '_', $token), $clausesFound, true);
                $inContent = preg_match('/\b' . preg_quote($token, '/') . '\b/', $sqlHaystack) === 1;
                if (!$inTypes && !$inClauses && !$inContent) {
                    $missingQueries[] = $token;
                }
            }
            $queriesPassed = empty($missingQueries);
            $queriesMsg = $queriesPassed
                ? 'All required queries (' . implode(', ', $requiredQueries) . ') verified'
                : 'Missing required queries: ' . implode(', ', $missingQueries);
        } else {
            $queriesPassed = true;
            $queriesMsg = 'Required query check skipped';
        }

        $this->storeChecks($subId, [
            'query_syntax'      => [$syntaxPassed, $syntaxMsg, ['statement_count' => $parsed['statement_count'] ?? 0]],
            'schema_compliance' => [$tablePassed, $tableMsg, ['created_tables' => $createdTables, 'missing_tables' => $missingTables]],
            'foreign_keys'      => [$fkPassed, $fkMsg, ['foreign_keys' => $foreignKeys]],
            'select_statements' => [$selectPassed, $selectMsg, ['select_count' => $selectCount, 'query_types' => $typesFound]],
            'required_queries'  => [$queriesPassed, $queriesMsg, ['required' => $requiredQueries, 'missing' => $missingQueries]],
        ]);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private function getRubricCriteria(Submission $submission)
    {
        $rubric = Rubric::where('exam_id', $submission->exam_id)
            ->with(['criteria' => function ($q) use ($submission) {
                $q->where('skill_type', $submission->skill_area)->with('testCases');
            }])
            ->latest()
            ->first();

        return $rubric ? $rubric->criteria : collect();
    }

    private function extractRuleConfig($criteria): array
    {
        $config = [];
        if (!$criteria) return $config;

        foreach ($criteria as $c) {
            if (!empty($c->rule_config) && is_array($c->rule_config)) {
                $config = array_merge($config, $c->rule_config);
            }
        }
        return $config;
    }

    private function storeChecks(int $subId, array $defs): void
    {
        foreach ($defs as $type => $info) {
            $passed  = $info[0];
            $message = $info[1];
            $extra   = $info[2] ?? [];

            $details = array_merge(['message' => $passed ? $message . ' — PASSED' : $message . ' — FAILED'], $extra);

            DeterministicCheck::create([
                'submission_id' => $subId,
                'check_type'    => $type,
                'status'        => $passed ? 'passed' : 'failed',
                'score'         => $passed ? 10.0 : 0.0,
                'details'       => json_encode($details),
            ]);
        }
    }

    private function heuristicScore(Submission $submission): array
    {
        $checks     = $submission->deterministicChecks;
        $total      = $checks->count();
        $passed     = $checks->where('status', 'passed')->count();
        $ratio      = $total > 0 ? $passed / $total : 0.5;
        $score      = (int) round(60 + ($ratio * 35));
        $confidence = (int) round(65 + ($ratio * 20));
        $area       = $submission->skill_area;
        $feedback   = match (true) {
            $score >= 90 => "Excellent {$area} submission. All major requirements and deterministic checks are met with high quality.",
            $score >= 75 => "Good {$area} submission. Most criteria and checks passed with minor areas for improvement.",
            $score >= 60 => "Satisfactory {$area} submission. Several requirements were incomplete.",
            default      => "The {$area} submission needs significant improvement. Key requirements are missing.",
        };
        return [$score, $feedback, $confidence];
    }
}
