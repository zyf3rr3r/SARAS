<?php

namespace App\Http\Controllers;

use App\Events\GradingStatusUpdated;
use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Support\ProctorAccess;
use App\Mail\ScoreReleasedMail;
use App\Services\FileParserService;
use App\Services\Judge0Service;
use App\Services\OllamaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;

class GradingController extends Controller
{
    public function __construct(
        protected OllamaService     $ollama,
        protected Judge0Service     $judge0,
        protected FileParserService $parser,
    ) {}

    // ─── Step 1: Deterministic Checks ─────────────────────────────────────

    public function runChecks($id)
    {
        $this->requireProctorScoringAccess();
        $submission = Submission::with('files', 'exam')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $submission->update(['status' => 'checking']);
        $this->broadcastStatus($submission);
        DeterministicCheck::where('submission_id', $id)->delete();

        $criteria = $this->getRubricCriteria($submission);
        $results = [];

        if ($submission->skill_area === 'web_development') {
            $filePaths = [];
            foreach ($submission->files as $file) {
                $fullPath = Storage::disk('local')->path($file->file_path);
                if (!file_exists($fullPath)) {
                    $fullPath = storage_path('app/' . $file->file_path);
                }
                $filePaths[] = $fullPath;
            }
            $results = $this->runWebDevelopmentChecks($filePaths, $submission->id, $criteria);
        } else {
            foreach ($submission->files as $file) {
                $fullPath = Storage::disk('local')->path($file->file_path);
                if (!file_exists($fullPath)) {
                    $fullPath = storage_path('app/' . $file->file_path);
                }

                $checks = match ($submission->skill_area) {
                    'word'        => $this->runWordChecks($fullPath, $submission->id, $criteria),
                    'spreadsheet' => $this->runSpreadsheetChecks($fullPath, $submission->id, $criteria),
                    'programming' => $this->runProgrammingChecks($fullPath, $submission->id, $criteria, $submission),
                    'database'    => $this->runDatabaseChecks($fullPath, $submission->id, $criteria),
                    default       => [],
                };
                $results = array_merge($results, $checks);
            }
        }

        $submission->update(['status' => 'checked']);
        $this->broadcastStatus($submission);
        AuditLog::create([
            'user_id'       => auth('api')->id() ?? $submission->student_id,
            'action'        => 'run_checks',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id
        ]);

        return response()->json(['message' => 'Deterministic checks completed', 'checks' => $results]);
    }

    public function getChecks($id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json(DeterministicCheck::where('submission_id', $id)->get());
    }

    // ─── Step 2: AI Assessment ─────────────────────────────────────────────

    public function runAiAssessment($id)
    {
        $this->requireProctorScoringAccess();
        $submission = Submission::with('files', 'deterministicChecks', 'exam')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $submission->update(['status' => 'ai_grading']);
        $this->broadcastStatus($submission);

        $modelMap = [
            'word'            => 'llama3.1',
            'spreadsheet'     => 'qwen3',
            'programming'     => 'qwen2.5-coder',
            'database'        => 'qwen2.5-coder',
            'web_development' => 'qwen2.5-coder',
        ];
        $model = $modelMap[$submission->skill_area] ?? 'llama3.1';

        $fileContent = '';
        foreach ($submission->files as $file) {
            try {
                $fullPath = Storage::disk('local')->path($file->file_path);
                if (!file_exists($fullPath)) {
                    $fullPath = storage_path('app/' . $file->file_path);
                }
                $parsed = $this->parser->parseFile($fullPath, $submission->skill_area);
                $fileContent .= ($parsed['content'] ?? '') . "\n";
            } catch (\Exception $e) {
                Log::warning("File parse for AI failed: " . $e->getMessage());
            }
        }

        $checkSummary = $submission->deterministicChecks->map(function ($c) {
            $details = json_decode($c->details, true);
            $msg = $details['message'] ?? $c->check_type;
            return "[{$c->check_type}]: " . strtoupper($c->status) . " - " . $msg;
        })->implode("\n");

        if ($this->ollama->isAvailable()) {
            try {
                $result     = $this->ollama->assess($submission->skill_area, $fileContent, $checkSummary, $model);
                $score      = $result['score'] ?? 70;
                $feedback   = $result['feedback'] ?? 'Assessment completed.';
                $confidence = $result['confidence'] ?? 80;
            } catch (\Exception $e) {
                Log::error("Ollama failed: " . $e->getMessage());
                [$score, $feedback, $confidence] = $this->heuristicScore($submission);
            }
        } else {
            [$score, $feedback, $confidence] = $this->heuristicScore($submission);
        }

        $assessment = AiAssessment::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'model_used'   => $model,
                'score'        => $score,
                'confidence'   => $confidence,
                'feedback'     => $feedback,
                'assessed_at'  => now()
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
        event(new GradingStatusUpdated($submission));
        AuditLog::create([
            'user_id'       => auth('api')->id() ?? $submission->student_id,
            'action'        => 'run_ai_assessment',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id
        ]);

        return response()->json($assessment);
    }

    public function getAiAssessment($id)
    {
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json(AiAssessment::where('submission_id', $id)->firstOrFail());
    }

    /**
     * Dispatch the full grading pipeline as an async queue job.
     */
    public function startGrading($id)
    {
        $this->requireProctorScoringAccess();
        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);

        if (in_array($submission->status, ['checking', 'checked', 'ai_grading'])) {
            return response()->json([
                'message' => 'Grading already in progress.',
                'status'  => $submission->status,
            ], 409);
        }

        $submission->update(['status' => 'queued']);
        $this->broadcastStatus($submission);

        try {
            ProcessGradingJob::dispatchSync($id);
        } catch (\Throwable $e) {
            Log::error("Grading execution error: " . $e->getMessage());
        }

        AuditLog::create([
            'user_id'       => auth('api')->id() ?? $submission->student_id,
            'action'        => 'start_grading',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
        ]);

        return response()->json([
            'message' => 'Grading queued. Poll /grading/' . $id . '/status for progress.',
            'status'  => 'queued',
        ], 202);
    }

    public function gradingStatus($id)
    {
        $submission = Submission::with('deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        return response()->json([
            'status'      => $submission->status,
            'checks'      => $submission->deterministicChecks,
            'ai'          => $submission->aiAssessment,
            'final_score' => $submission->finalScore
        ]);
    }

    public function confirmScore(Request $request, $id)
    {
        $this->requireProctorScoringAccess();

        $submission = Submission::findOrFail($id);
        ProctorAccess::requireSubmission(auth('api')->user(), $submission);
        $request->validate([
            'faculty_score' => 'sometimes|numeric|min:0|max:100',
            'feedback' => 'nullable|string|max:10000',
        ]);
        $finalScore = DB::transaction(function () use ($request, $submission, $id) {
            $finalScore = FinalScore::where('submission_id', $id)->lockForUpdate()->firstOrFail();
            $confirmedScore = $request->faculty_score ?? $finalScore->ai_score;
            abort_if($confirmedScore === null, 422, 'A score must exist before a Proctor can confirm it.');

            $oldValues = $finalScore->only([
                'faculty_score', 'proctor_score', 'final_score', 'faculty_feedback',
                'proctor_feedback', 'reviewed_by', 'status', 'confirmed_at',
                'is_released', 'released_at', 'released_by',
            ]);

            $finalScore->update([
                'faculty_score' => $confirmedScore,
                'proctor_score' => $confirmedScore,
                'final_score' => $confirmedScore,
                'faculty_feedback' => $request->feedback,
                'proctor_feedback' => $request->feedback,
                'reviewed_by' => auth('api')->id(),
                'status' => $request->has('faculty_score') ? 'overridden' : 'confirmed',
                'confirmed_at' => now(),
                'is_released' => false,
                'released_at' => null,
                'released_by' => null,
            ]);
            $submission->update(['status' => 'graded']);

            AuditLog::create([
                'user_id' => auth('api')->id(),
                'action' => 'confirm_score',
                'resource_type' => 'Submission',
                'resource_id' => $submission->id,
                'old_values' => $oldValues,
                'new_values' => $finalScore->fresh()->only([
                    'faculty_score', 'proctor_score', 'final_score', 'faculty_feedback',
                    'proctor_feedback', 'reviewed_by', 'status', 'confirmed_at',
                    'is_released', 'released_at', 'released_by',
                ]),
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return $finalScore->fresh();
        });

        event(new GradingStatusUpdated($submission));
        return response()->json([
            'message' => 'Score confirmed. The result has not been released.',
            'final_score' => $finalScore,
        ]);
    }

    private function requireProctorScoringAccess(): void
    {
        abort_unless(
            auth('api')->user()?->role === 'proctor',
            403,
            'Only authorized Proctor Evaluators can perform academic scoring actions.'
        );
    }

    // ─── Dynamic Word Checks ───────────────────────────────────────────────────

    private function runWordChecks(string $filePath, int $subId, $criteria): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseDocx($filePath);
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

        return $this->storeChecks($subId, [
            'document_structure'   => [$headingPassed, $headingMsg, ['found' => $parsed['headings'] ?? [], 'missing' => $missingHeadings]],
            'word_count'           => [$wordPassed, $wordMsg, ['word_count' => $wordCount, 'required' => $minWords]],
            'paragraph_count'      => [$paraPassed, $paraMsg, ['paragraph_count' => $paraCount, 'required' => $minParagraphs]],
            'content_requirements' => [$contentPassed, $contentMsg, ['content_length' => $contentLen]],
        ]);
    }

    // ─── Dynamic Spreadsheet Checks ──────────────────────────────────────────

    private function runSpreadsheetChecks(string $filePath, int $subId, $criteria): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseXlsx($filePath);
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

        return $this->storeChecks($subId, [
            'formula_presence' => [$formulaPassed, $formulaMsg, ['used' => $usedFormulas, 'missing' => $missingFormulas, 'total_formulas' => $parsed['formula_count'] ?? 0]],
            'sheet_structure'  => [$sheetPassed, $sheetMsg, ['sheet_count' => $sheetCount]],
            'data_rows'        => [$rowPassed, $rowMsg, ['row_count' => $rowCount, 'min_required' => $minRows]],
            'chart_presence'   => [$chartPassed, $chartMsg, ['has_charts' => $hasCharts]],
        ]);
    }

    // ─── Dynamic Programming Checks ──────────────────────────────────────────

    private function runProgrammingChecks(string $filePath, int $subId, $criteria, ?Submission $submission = null): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseCode($filePath);
        } catch (\Exception $e) {
            Log::warning($e->getMessage());
        }

        $sourceCode = $parsed['content'] ?? '';
        $skillLang = $submission?->exam?->skills?->firstWhere('skill_type', 'programming')?->programming_language;
        $language = $skillLang ?: ($parsed['language'] ?? 'python');

        // Retrieve test cases from criteria if defined
        $testCases = [];
        foreach ($criteria as $criterion) {
            if ($criterion->testCases && $criterion->testCases->isNotEmpty()) {
                foreach ($criterion->testCases as $tc) {
                    $testCases[] = $tc->toArray();
                }
            }
        }

        // Validate Syntax
        $syn = $this->judge0->validateSyntax($sourceCode, $language);
        $syntaxPassed = $syn['passed'] ?? false;
        $syntaxMsg = $syn['message'] ?? 'Syntax validated';

        // Run Test Cases Suite
        $testSuite = $this->judge0->runTestCases($sourceCode, $language, $testCases);
        $execPassed = $testSuite['pass_rate'] >= 75.0 || ($testSuite['passed_tests'] > 0);
        $execMsg = "Test Cases: {$testSuite['passed_tests']}/{$testSuite['total_tests']} passed ({$testSuite['pass_rate']}%)";

        $fnCount = $parsed['function_count'] ?? 0;
        $classCount = $parsed['class_count'] ?? 0;
        $structPassed = ($fnCount > 0 || $classCount > 0);
        $structMsg = "Modular structure: {$fnCount} functions, {$classCount} classes detected";

        $importCount = $parsed['import_count'] ?? 0;
        $importPassed = $importCount > 0 || strlen($sourceCode) > 50;
        $importMsg = "Imports/Libraries: {$importCount} import statements verified";

        return $this->storeChecks($subId, [
            'syntax_validation' => [$syntaxPassed, $syntaxMsg, ['details' => $syn]],
            'test_suite'        => [$execPassed, $execMsg, $testSuite],
            'code_structure'    => [$structPassed, $structMsg, ['functions' => $parsed['functions_found'] ?? [], 'classes' => $parsed['classes_found'] ?? []]],
            'required_imports'  => [$importPassed, $importMsg, ['import_count' => $importCount]],
        ]);
    }

    // ─── Dynamic Web Development Checks ───────────────────────────────────────

    private function runWebDevelopmentChecks(array $filePaths, int $subId, $criteria): array
    {
        $parsed = $this->parser->parseWebProjectFiles($filePaths);
        $manifest = $parsed['manifest'] ?? [];
        $html = $parsed['html'] ?? [];
        $css = $parsed['css'] ?? [];
        $js = $parsed['js'] ?? [];
        $php = $parsed['php'] ?? [];
        $sql = $parsed['sql'] ?? [];

        // 1. Frontend Structure (HTML forms, tables, semantic structure)
        $hasHtmlFiles = ($html['file_count'] ?? 0) > 0 || ($php['file_count'] ?? 0) > 0;
        $htmlPassed = $hasHtmlFiles && ($html['has_form'] || $html['has_inputs'] || ($html['file_count'] ?? 0) >= 1);
        $htmlMsg = $htmlPassed
            ? "Frontend markup verified (" . count($manifest['html'] ?? []) . " HTML file(s)" . ($html['has_form'] ? ", forms & input controls detected" : "") . ")"
            : "No frontend HTML pages or forms detected";

        // 2. Visual Styling (CSS files & responsiveness)
        $cssFilesCount = count($manifest['css'] ?? []);
        $cssPassed = $cssFilesCount > 0;
        $cssMsg = $cssPassed
            ? "Visual stylesheets verified ({$cssFilesCount} CSS file(s)" . ($css['has_responsive'] ? ", responsive @media queries detected" : "") . ")"
            : "No dedicated CSS stylesheets detected";

        // 3. Client-side Interactivity (JavaScript)
        $jsFilesCount = count($manifest['js'] ?? []);
        $jsPassed = $jsFilesCount > 0 || ($js['function_count'] ?? 0) > 0;
        $jsMsg = $jsPassed
            ? "Client interactivity verified ({$jsFilesCount} script(s), {$js['function_count']} function(s)" . ($js['has_events'] ? ", DOM event handlers active" : "") . ")"
            : "No JavaScript scripts detected";

        // 4. Backend Processing & Syntax (PHP)
        $phpFilesCount = count($manifest['php'] ?? []);
        $phpSyntaxOk = $php['syntax_valid'] ?? true;
        $phpPassed = $phpFilesCount > 0 && $phpSyntaxOk;
        $phpMsg = $phpFilesCount > 0
            ? ($phpSyntaxOk
                ? "Backend PHP verified ({$phpFilesCount} script(s), syntax valid" . ($php['handles_request'] ? ", request routing active" : "") . ")"
                : "PHP syntax error: " . implode('; ', array_slice($php['syntax_errors'] ?? [], 0, 2)))
            : "No PHP backend scripts found";

        // 5. Database Integration (SQL schema or PHP DB connectivity)
        $sqlFilesCount = count($manifest['sql'] ?? []);
        $hasTables = !empty($sql['tables_created']);
        $hasDbCalls = $php['db_operations'] ?? false;
        $dbPassed = $sqlFilesCount > 0 || $hasTables || $hasDbCalls;
        $dbMsg = $dbPassed
            ? "Database integration verified (" . ($hasTables ? implode(', ', $sql['tables_created']) . " tables" : "SQL DDL/seed scripts active") . ($hasDbCalls ? ", PHP database operations verified" : "") . ")"
            : "No database schema script or PDO/MySQLi connections detected";

        return $this->storeChecks($subId, [
            'frontend_structure'   => [$htmlPassed, $htmlMsg, ['manifest' => $manifest['html'] ?? [], 'details' => $html]],
            'styling_and_layout'   => [$cssPassed, $cssMsg, ['manifest' => $manifest['css'] ?? [], 'details' => $css]],
            'client_interactivity' => [$jsPassed, $jsMsg, ['manifest' => $manifest['js'] ?? [], 'details' => $js]],
            'backend_processing'   => [$phpPassed, $phpMsg, ['manifest' => $manifest['php'] ?? [], 'details' => $php]],
            'database_integration' => [$dbPassed, $dbMsg, ['manifest' => $manifest['sql'] ?? [], 'details' => $sql]],
        ]);
    }

    // ─── Dynamic Database Checks ─────────────────────────────────────────────

    private function runDatabaseChecks(string $filePath, int $subId, $criteria): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseSql($filePath);
        } catch (\Exception $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $requiredTables = $ruleConfig['required_tables'] ?? [];
        $requireForeignKeys = $ruleConfig['require_foreign_keys'] ?? false;
        $requiredQueries = $ruleConfig['required_queries'] ?? [];

        // Schema / Table Check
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

        // Foreign Key / Relational Constraints
        $foreignKeys = $parsed['foreign_keys'] ?? [];
        $fkPassed = $requireForeignKeys ? !empty($foreignKeys) : true;
        $fkMsg = !empty($foreignKeys)
            ? 'Relational constraints / foreign keys verified (' . count($foreignKeys) . ' found)'
            : ($requireForeignKeys ? 'Missing required FOREIGN KEY constraints' : 'Relational constraints check passed');

        // Query Types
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

        return $this->storeChecks($subId, [
            'query_syntax'      => [$syntaxPassed, $syntaxMsg, ['statement_count' => $parsed['statement_count'] ?? 0]],
            'schema_compliance' => [$tablePassed, $tableMsg, ['created_tables' => $createdTables, 'missing_tables' => $missingTables]],
            'foreign_keys'      => [$fkPassed, $fkMsg, ['foreign_keys' => $foreignKeys]],
            'select_statements' => [$selectPassed, $selectMsg, ['select_count' => $selectCount, 'query_types' => $typesFound]],
            'required_queries'  => [$queriesPassed, $queriesMsg, ['required' => $requiredQueries, 'missing' => $missingQueries]],
        ]);
    }

    // ─── Helpers ───────────────────────────────────────────────────────────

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

    private function storeChecks(int $subId, array $defs): array
    {
        $results = [];
        foreach ($defs as $type => $info) {
            $passed  = $info[0];
            $message = $info[1];
            $extra   = $info[2] ?? [];

            $details = array_merge(['message' => $passed ? $message . ' — PASSED' : $message . ' — FAILED'], $extra);

            $results[] = DeterministicCheck::create([
                'submission_id' => $subId,
                'check_type'    => $type,
                'status'        => $passed ? 'passed' : 'failed',
                'score'         => $passed ? 10.0 : 0.0,
                'details'       => json_encode($details),
            ])->toArray();
        }
        return $results;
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

    private function broadcastStatus(Submission $submission): void
    {
        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug("GradingController: Broadcast skipped: " . $e->getMessage());
        }
    }
}
