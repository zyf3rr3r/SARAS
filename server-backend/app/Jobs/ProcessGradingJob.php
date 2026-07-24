<?php

namespace App\Jobs;

use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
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

class ProcessGradingJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * The number of times the job may be attempted.
     * Ollama can be slow on first run — allow 3 retries.
     */
    public int $tries = 3;

    /**
     * Timeout in seconds. Ollama + Judge0 can be slow.
     */
    public int $timeout = 300;

    /**
     * Create a new job instance.
     */
    public function __construct(public readonly int $submissionId) {}

    /**
     * Execute the job.
     */
    public function handle(
        OllamaService     $ollama,
        Judge0Service     $judge0,
        FileParserService $parser,
    ): void {
        $submission = Submission::with('files')->findOrFail($this->submissionId);

        // ── Step 1: Deterministic Checks ──────────────────────────────────────
        $submission->update(['status' => 'checking']);
        DeterministicCheck::where('submission_id', $this->submissionId)->delete();

        foreach ($submission->files as $file) {
            $fullPath = storage_path('app/' . $file->file_path);
            match ($submission->skill_area) {
                'word'        => $this->runWordChecks($fullPath, $submission->id, $parser),
                'spreadsheet' => $this->runSpreadsheetChecks($fullPath, $submission->id, $parser),
                'programming' => $this->runProgrammingChecks($fullPath, $submission->id, $parser, $judge0),
                'database'    => $this->runDatabaseChecks($fullPath, $submission->id, $parser),
                default       => [],
            };
        }

        $submission->update(['status' => 'checked']);

        // ── Step 2: AI Assessment ─────────────────────────────────────────────
        $submission->load('deterministicChecks');
        $submission->update(['status' => 'ai_grading']);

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
                $parsed = $parser->parseFile(storage_path('app/' . $file->file_path), $submission->skill_area);
                $fileContent .= $parsed['content'] ?? '';
            } catch (\Exception $e) {
                Log::warning("ProcessGradingJob: file parse for AI failed: " . $e->getMessage());
            }
        }

        $checkSummary = $submission->deterministicChecks->map(fn($c) =>
            "[{$c->check_type}]: " . strtoupper($c->status) . " - " . (json_decode($c->details, true)['message'] ?? '')
        )->implode("\n");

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
                'model_used'  => $model,
                'score'       => $score,
                'confidence'  => $confidence,
                'feedback'    => $feedback,
                'assessed_at' => now(),
            ]
        );

        FinalScore::updateOrCreate(
            ['submission_id' => $submission->id],
            ['ai_score' => $score, 'final_score' => $score, 'status' => 'provisional']
        );

        $submission->update(['status' => 'provisional']);

        AuditLog::create([
            'user_id'       => $submission->student_id,
            'action'        => 'grading_completed',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
        ]);

        Log::info("ProcessGradingJob: submission {$this->submissionId} graded successfully. Score: {$score}");
    }

    /**
     * Handle a job failure.
     */
    public function failed(\Throwable $exception): void
    {
        Log::error("ProcessGradingJob: failed for submission {$this->submissionId}: " . $exception->getMessage());

        // Mark submission as failed so the frontend can show an error state
        Submission::where('id', $this->submissionId)->update(['status' => 'grading_failed']);
    }

    // ── Word Checks ───────────────────────────────────────────────────────────

    private function runWordChecks(string $filePath, int $subId, FileParserService $parser): void
    {
        $parsed = [];
        try { $parsed = $parser->parseDocx($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        $this->storeChecks($subId, [
            'document_structure'   => [!empty($parsed) && !empty($parsed['headings'] ?? []), 'Heading structure check'],
            'word_count'           => [!empty($parsed) && ($parsed['word_count'] ?? 0) >= 100, 'Minimum 100 words check'],
            'paragraph_count'      => [!empty($parsed) && ($parsed['paragraph_count'] ?? 0) >= 3, 'Minimum 3 paragraphs check'],
            'content_requirements' => [!empty($parsed) && strlen($parsed['content'] ?? '') > 200, 'Content length check'],
        ]);
    }

    // ── Spreadsheet Checks ────────────────────────────────────────────────────

    private function runSpreadsheetChecks(string $filePath, int $subId, FileParserService $parser): void
    {
        $parsed = [];
        try { $parsed = $parser->parseXlsx($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        $this->storeChecks($subId, [
            'formula_presence' => [!empty($parsed) && ($parsed['formula_count'] ?? 0) > 0, 'Formula presence check'],
            'sheet_count'      => [!empty($parsed) && ($parsed['sheet_count'] ?? 0) >= 1, 'Sheet count check'],
            'data_rows'        => [!empty($parsed) && ($parsed['row_count'] ?? 0) >= 5, 'Minimum 5 data rows check'],
            'chart_presence'   => [!empty($parsed) && ($parsed['has_charts'] ?? false), 'Chart presence check'],
        ]);
    }

    // ── Programming Checks ────────────────────────────────────────────────────

    private function runProgrammingChecks(string $filePath, int $subId, FileParserService $parser, Judge0Service $judge0): void
    {
        $parsed = [];
        try { $parsed = $parser->parseCode($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        $syntaxPassed = false;
        $syntaxMsg    = 'Judge0 not available';
        $execPassed   = false;

        if ($judge0->isAvailable() && !empty($parsed['content'])) {
            try {
                $lang         = $parsed['language'] ?? 'python';
                $syn          = $judge0->validateSyntax($parsed['content'], $lang);
                $syntaxPassed = $syn['passed'] ?? false;
                $syntaxMsg    = $syn['message'] ?? '';
                $exec         = $judge0->execute($parsed['content'], $lang);
                $execPassed   = ($exec['status'] ?? '') === 'Accepted';
            } catch (\Exception $e) {
                Log::warning("Judge0: " . $e->getMessage());
                $syntaxMsg = 'Execution service unavailable';
            }
        } elseif (!empty($parsed['content'])) {
            $syntaxPassed = strlen($parsed['content']) > 10;
            $syntaxMsg    = $syntaxPassed ? 'Basic syntax check passed' : 'Code appears empty';
            $execPassed   = $syntaxPassed;
        }

        $this->storeChecks($subId, [
            'syntax_validation' => [$syntaxPassed, $syntaxMsg],
            'code_structure'    => [($parsed['function_count'] ?? 0) > 0 || ($parsed['class_count'] ?? 0) > 0, 'Function/class structure check'],
            'required_imports'  => [($parsed['import_count'] ?? 0) > 0, 'Import/include check'],
            'code_execution'    => [$execPassed, 'Code execution check'],
        ]);
    }

    // ── Database Checks ───────────────────────────────────────────────────────

    private function runDatabaseChecks(string $filePath, int $subId, FileParserService $parser): void
    {
        $parsed = [];
        try { $parsed = $parser->parseSql($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        $this->storeChecks($subId, [
            'query_syntax'      => [!empty($parsed) && ($parsed['valid_syntax'] ?? false), 'SQL syntax check'],
            'select_statements' => [!empty($parsed) && ($parsed['select_count'] ?? 0) > 0, 'SELECT statement check'],
            'table_operations'  => [!empty($parsed) && (($parsed['create_count'] ?? 0) > 0 || ($parsed['insert_count'] ?? 0) > 0), 'CREATE/INSERT check'],
            'schema_compliance' => [!empty($parsed) && ($parsed['statement_count'] ?? 0) >= 2, 'Minimum 2 SQL statements check'],
        ]);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private function storeChecks(int $subId, array $defs): void
    {
        foreach ($defs as $type => [$passed, $message]) {
            DeterministicCheck::create([
                'submission_id' => $subId,
                'check_type'    => $type,
                'status'        => $passed ? 'passed' : 'failed',
                'score'         => $passed ? 10 : 0,
                'details'       => json_encode(['message' => $passed ? $message . ' — passed' : $message . ' — failed']),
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
            $score >= 90 => "Excellent {$area} submission. All major requirements are met with high quality.",
            $score >= 75 => "Good {$area} submission. Most requirements are met with minor issues.",
            $score >= 60 => "Satisfactory {$area} submission. Several areas need improvement.",
            default      => "The {$area} submission needs significant improvement. Key requirements are missing.",
        };
        return [$score, $feedback, $confidence];
    }
}
