<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * OllamaService
 *
 * Handles communication with the locally hosted Ollama LLM server.
 * Supports model routing based on skill area:
 *   - word/spreadsheet → llama3.1 or qwen3
 *   - programming/database → qwen2.5-coder
 */
class OllamaService
{
    protected string $baseUrl;
    protected int $timeout;

    public function __construct()
    {
        $this->baseUrl = config('services.ollama.url', 'http://localhost:11434');
        $this->timeout = config('services.ollama.timeout', 120);
    }

    /**
     * Select the appropriate model based on skill area.
     */
    public function selectModel(string $skillArea): string
    {
        return match ($skillArea) {
            'programming', 'database' => 'qwen2.5-coder',
            'spreadsheet'             => 'qwen3',
            default                   => 'llama3.1',
        };
    }

    /**
     * Send a prompt to Ollama and return the response.
     */
    public function generate(string $model, string $prompt): array
    {
        try {
            $response = Http::timeout($this->timeout)
                ->post("{$this->baseUrl}/api/generate", [
                    'model'  => $model,
                    'prompt' => $prompt,
                    'stream' => false,
                ]);

            if ($response->successful()) {
                return [
                    'success'  => true,
                    'response' => $response->json('response', ''),
                    'model'    => $model,
                ];
            }

            Log::error('Ollama API error', ['status' => $response->status(), 'body' => $response->body()]);
            return ['success' => false, 'error' => 'Ollama API returned error: ' . $response->status()];
        } catch (\Exception $e) {
            Log::error('Ollama connection failed', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Ollama unavailable: ' . $e->getMessage()];
        }
    }

    /**
     * Build a prompt for evaluating a Word Processing submission.
     */
    public function buildWordPrompt(string $content, array $rubricCriteria, array $checksResults): string
    {
        $criteria = collect($rubricCriteria)->map(fn($c) => "- {$c['criteria']}: {$c['description']}")->implode("\n");
        $checks   = collect($checksResults)->map(fn($c) => "- {$c['check_type']}: {$c['status']}")->implode("\n");

        return <<<PROMPT
You are an expert evaluator for a Practical Revalida exam in IT education.

Evaluate this Word Processing submission based on the rubric criteria below.

RUBRIC CRITERIA:
{$criteria}

DETERMINISTIC CHECK RESULTS:
{$checks}

DOCUMENT CONTENT:
{$content}

Provide your evaluation in this exact JSON format:
{
  "score": <number 0-100>,
  "confidence": <number 0-100>,
  "feedback": "<detailed feedback>",
  "rubric_breakdown": {
    "document_structure": <score>,
    "formatting": <score>,
    "content_quality": <score>
  }
}
PROMPT;
    }

    /**
     * Build a prompt for evaluating a Programming submission.
     */
    public function buildProgrammingPrompt(string $code, array $rubricCriteria, array $executionResults): string
    {
        $criteria  = collect($rubricCriteria)->map(fn($c) => "- {$c['criteria']}: {$c['description']}")->implode("\n");
        $execution = json_encode($executionResults, JSON_PRETTY_PRINT);

        return <<<PROMPT
You are an expert code reviewer for a Practical Revalida exam in IT education.

Evaluate this programming submission based on the rubric criteria below.

RUBRIC CRITERIA:
{$criteria}

CODE EXECUTION RESULTS:
{$execution}

CODE SUBMISSION:
{$code}

Provide your evaluation in this exact JSON format:
{
  "score": <number 0-100>,
  "confidence": <number 0-100>,
  "feedback": "<detailed code review feedback>",
  "rubric_breakdown": {
    "code_quality": <score>,
    "functionality": <score>,
    "best_practices": <score>
  }
}
PROMPT;
    }

    /**
     * Build a prompt for evaluating a Database submission.
     */
    public function buildDatabasePrompt(string $sql, array $rubricCriteria, array $executionResults): string
    {
        $criteria  = collect($rubricCriteria)->map(fn($c) => "- {$c['criteria']}: {$c['description']}")->implode("\n");
        $execution = json_encode($executionResults, JSON_PRETTY_PRINT);

        return <<<PROMPT
You are an expert database evaluator for a Practical Revalida exam in IT education.

Evaluate this SQL/Database submission based on the rubric criteria below.

RUBRIC CRITERIA:
{$criteria}

QUERY EXECUTION RESULTS:
{$execution}

SQL SUBMISSION:
{$sql}

Provide your evaluation in this exact JSON format:
{
  "score": <number 0-100>,
  "confidence": <number 0-100>,
  "feedback": "<detailed database evaluation feedback>",
  "rubric_breakdown": {
    "query_syntax": <score>,
    "query_logic": <score>,
    "schema_design": <score>
  }
}
PROMPT;
    }

    /**
     * Parse a JSON response from Ollama.
     */
    public function parseJsonResponse(string $response): array
    {
        // Extract JSON from the response (Ollama may include extra text)
        preg_match('/\{.*\}/s', $response, $matches);
        if (!empty($matches[0])) {
            $decoded = json_decode($matches[0], true);
            if ($decoded !== null) {
                return $decoded;
            }
        }

        // Fallback: return a default structure
        return [
            'score'      => 70,
            'confidence' => 50,
            'feedback'   => $response,
            'rubric_breakdown' => [],
        ];
    }

    /**
     * Check if Ollama is available.
     */
    public function isAvailable(): bool
    {
        try {
            $response = Http::timeout(5)->get("{$this->baseUrl}/api/tags");
            return $response->successful();
        } catch (\Exception $e) {
            return false;
        }
    }

    /**
     * List available models.
     */
    public function listModels(): array
    {
        try {
            $response = Http::timeout(10)->get("{$this->baseUrl}/api/tags");
            if ($response->successful()) {
                return $response->json('models', []);
            }
        } catch (\Exception $e) {
            Log::error('Failed to list Ollama models', ['error' => $e->getMessage()]);
        }
        return [];
    }

    /**
     * High-level assess method used by GradingController.
     * Builds the appropriate prompt and calls Ollama, returns score/feedback/confidence.
     */
    public function assess(string $skillArea, string $fileContent, string $checkSummary, string $model): array
    {
        $prompt = match ($skillArea) {
            'word', 'spreadsheet' => $this->buildWordPrompt($fileContent, [], [['result' => $checkSummary]]),
            'programming'         => $this->buildProgrammingPrompt($fileContent, [], [['output' => $checkSummary]]),
            'database'            => $this->buildDatabasePrompt($fileContent, [], [['result' => $checkSummary]]),
            default               => $this->buildWordPrompt($fileContent, [], []),
        };

        $response = $this->generate($model, $prompt);
        $parsed   = $this->parseJsonResponse($response['response'] ?? '');

        return [
            'score'      => $parsed['score'] ?? 70,
            'feedback'   => $parsed['feedback'] ?? ($response['response'] ?? 'Assessment completed.'),
            'confidence' => $parsed['confidence'] ?? 80,
        ];
    }

}

