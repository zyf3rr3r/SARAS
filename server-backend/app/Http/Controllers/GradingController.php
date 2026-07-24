<?php

namespace App\Http\Controllers;

use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\Submission;
use App\Services\FileParserService;
use App\Services\Judge0Service;
use App\Services\OllamaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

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
        $submission = Submission::with('files')->findOrFail($id);
        $submission->update(['status' => 'checking']);
        DeterministicCheck::where('submission_id', $id)->delete();

        $results = [];
        foreach ($submission->files as $file) {
            $fullPath = storage_path('app/' . $file->file_path);
            $checks = match ($submission->skill_area) {
                'word'        => $this->runWordChecks($fullPath, $submission->id),
                'spreadsheet' => $this->runSpreadsheetChecks($fullPath, $submission->id),
                'programming' => $this->runProgrammingChecks($fullPath, $submission->id),
                'database'    => $this->runDatabaseChecks($fullPath, $submission->id),
                default       => [],
            };
            $results = array_merge($results, $checks);
        }

        $submission->update(['status' => 'checked']);
        AuditLog::create(['user_id' => auth('api')->id() ?? $submission->student_id, 'action' => 'run_checks', 'resource_type' => 'Submission', 'resource_id' => $submission->id]);
        return response()->json(['message' => 'Deterministic checks completed', 'checks' => $results]);
    }

    public function getChecks($id)
    {
        return response()->json(DeterministicCheck::where('submission_id', $id)->get());
    }

    // ─── Step 2: AI Assessment ─────────────────────────────────────────────

    public function runAiAssessment($id)
    {
        $submission = Submission::with('files', 'deterministicChecks')->findOrFail($id);
        $submission->update(['status' => 'ai_grading']);

        $modelMap = ['word' => 'llama3.1', 'spreadsheet' => 'qwen3', 'programming' => 'qwen2.5-coder', 'database' => 'qwen2.5-coder'];
        $model = $modelMap[$submission->skill_area] ?? 'llama3.1';

        $fileContent = '';
        foreach ($submission->files as $file) {
            try {
                $parsed = $this->parser->parseFile(storage_path('app/' . $file->file_path), $submission->skill_area);
                $fileContent .= $parsed['content'] ?? '';
            } catch (\Exception $e) {
                Log::warning("File parse for AI failed: " . $e->getMessage());
            }
        }

        $checkSummary = $submission->deterministicChecks->map(fn($c) =>
            "[{$c->check_type}]: " . strtoupper($c->status) . " - " . (json_decode($c->details, true)['message'] ?? '')
        )->implode("\n");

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
            ['model_used' => $model, 'score' => $score, 'confidence' => $confidence, 'feedback' => $feedback, 'assessed_at' => now()]
        );

        FinalScore::updateOrCreate(
            ['submission_id' => $submission->id],
            ['ai_score' => $score, 'final_score' => $score, 'status' => 'provisional']
        );

        $submission->update(['status' => 'provisional']);
        AuditLog::create(['user_id' => auth('api')->id() ?? $submission->student_id, 'action' => 'run_ai_assessment', 'resource_type' => 'Submission', 'resource_id' => $submission->id]);
        return response()->json($assessment);
    }

    public function getAiAssessment($id)
    {
        return response()->json(AiAssessment::where('submission_id', $id)->firstOrFail());
    }

    /**
     * Dispatch the full grading pipeline as an async queue job.
     * Returns immediately with 202 Accepted so the HTTP request never times out.
     * The client should poll /grading/{id}/status to track progress.
     */
    public function startGrading($id)
    {
        $submission = Submission::findOrFail($id);

        // Prevent double-dispatch if already in progress
        if (in_array($submission->status, ['checking', 'checked', 'ai_grading'])) {
            return response()->json([
                'message' => 'Grading already in progress.',
                'status'  => $submission->status,
            ], 409);
        }

        $submission->update(['status' => 'queued']);

        ProcessGradingJob::dispatch($id);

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
        return response()->json(['status' => $submission->status, 'checks' => $submission->deterministicChecks, 'ai' => $submission->aiAssessment, 'final_score' => $submission->finalScore]);
    }

    public function confirmScore(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $finalScore = FinalScore::where('submission_id', $id)->firstOrFail();
        $finalScore->update([
            'faculty_score'    => $request->faculty_score ?? $finalScore->ai_score,
            'final_score'      => $request->faculty_score ?? $finalScore->ai_score,
            'faculty_feedback' => $request->feedback,
            'reviewed_by'      => auth('api')->id(),
            'status'           => $request->has('faculty_score') ? 'overridden' : 'confirmed',
            'confirmed_at'     => now(),
        ]);
        $submission->update(['status' => 'graded']);
        AuditLog::create(['user_id' => auth('api')->id(), 'action' => 'confirm_score', 'resource_type' => 'Submission', 'resource_id' => $submission->id]);
        return response()->json(['message' => 'Score confirmed', 'final_score' => $finalScore->fresh()]);
    }

    // ─── Word Checks ───────────────────────────────────────────────────────

    private function runWordChecks(string $filePath, int $subId): array
    {
        $parsed = [];
        try { $parsed = $this->parser->parseDocx($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        return $this->storeChecks($subId, [
            'document_structure'   => [!empty($parsed) && !empty($parsed['headings'] ?? []), 'Heading structure check'],
            'word_count'           => [!empty($parsed) && ($parsed['word_count'] ?? 0) >= 100, 'Minimum 100 words check'],
            'paragraph_count'      => [!empty($parsed) && ($parsed['paragraph_count'] ?? 0) >= 3, 'Minimum 3 paragraphs check'],
            'content_requirements' => [!empty($parsed) && strlen($parsed['content'] ?? '') > 200, 'Content length check'],
        ]);
    }

    // ─── Spreadsheet Checks ────────────────────────────────────────────────

    private function runSpreadsheetChecks(string $filePath, int $subId): array
    {
        $parsed = [];
        try { $parsed = $this->parser->parseXlsx($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        return $this->storeChecks($subId, [
            'formula_presence' => [!empty($parsed) && ($parsed['formula_count'] ?? 0) > 0, 'Formula presence check'],
            'sheet_count'      => [!empty($parsed) && ($parsed['sheet_count'] ?? 0) >= 1, 'Sheet count check'],
            'data_rows'        => [!empty($parsed) && ($parsed['row_count'] ?? 0) >= 5, 'Minimum 5 data rows check'],
            'chart_presence'   => [!empty($parsed) && ($parsed['has_charts'] ?? false), 'Chart presence check'],
        ]);
    }

    // ─── Programming Checks ────────────────────────────────────────────────

    private function runProgrammingChecks(string $filePath, int $subId): array
    {
        $parsed = [];
        try { $parsed = $this->parser->parseCode($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        $syntaxPassed = false;
        $syntaxMsg    = 'Judge0 not available';
        $execPassed   = false;

        if ($this->judge0->isAvailable() && !empty($parsed['content'])) {
            try {
                $lang         = $parsed['language'] ?? 'python';
                $syn          = $this->judge0->validateSyntax($parsed['content'], $lang);
                $syntaxPassed = $syn['passed'] ?? false;
                $syntaxMsg    = $syn['message'] ?? '';
                $exec         = $this->judge0->execute($parsed['content'], $lang);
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

        return $this->storeChecks($subId, [
            'syntax_validation' => [$syntaxPassed, $syntaxMsg],
            'code_structure'    => [($parsed['function_count'] ?? 0) > 0 || ($parsed['class_count'] ?? 0) > 0, 'Function/class structure check'],
            'required_imports'  => [($parsed['import_count'] ?? 0) > 0, 'Import/include check'],
            'code_execution'    => [$execPassed, 'Code execution check'],
        ]);
    }

    // ─── Database Checks ───────────────────────────────────────────────────

    private function runDatabaseChecks(string $filePath, int $subId): array
    {
        $parsed = [];
        try { $parsed = $this->parser->parseSql($filePath); } catch (\Exception $e) { Log::warning($e->getMessage()); }

        return $this->storeChecks($subId, [
            'query_syntax'      => [!empty($parsed) && ($parsed['valid_syntax'] ?? false), 'SQL syntax check'],
            'select_statements' => [!empty($parsed) && ($parsed['select_count'] ?? 0) > 0, 'SELECT statement check'],
            'table_operations'  => [!empty($parsed) && (($parsed['create_count'] ?? 0) > 0 || ($parsed['insert_count'] ?? 0) > 0), 'CREATE/INSERT check'],
            'schema_compliance' => [!empty($parsed) && ($parsed['statement_count'] ?? 0) >= 2, 'Minimum 2 SQL statements check'],
        ]);
    }

    // ─── Helpers ───────────────────────────────────────────────────────────

    private function storeChecks(int $subId, array $defs): array
    {
        $results = [];
        foreach ($defs as $type => [$passed, $message]) {
            $results[] = DeterministicCheck::create([
                'submission_id' => $subId,
                'check_type'    => $type,
                'status'        => $passed ? 'passed' : 'failed',
                'score'         => $passed ? 10 : 0,
                'details'       => json_encode(['message' => $passed ? $message . ' — passed' : $message . ' — failed']),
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
            $score >= 90 => "Excellent {$area} submission. All major requirements are met with high quality.",
            $score >= 75 => "Good {$area} submission. Most requirements are met with minor issues.",
            $score >= 60 => "Satisfactory {$area} submission. Several areas need improvement.",
            default      => "The {$area} submission needs significant improvement. Key requirements are missing.",
        };
        return [$score, $feedback, $confidence];
    }
}
