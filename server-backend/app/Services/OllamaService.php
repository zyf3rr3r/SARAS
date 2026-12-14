<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class OllamaService
{
    protected string $baseUrl;
    protected string $defaultModel;
    protected int $timeout;
    protected int $numCtx;
    protected float $temperature;
    protected float $topP;
    protected int $topK;
    protected int $seed;
    protected int $numPredict;
    protected string $promptVersion;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.ollama.url', 'http://localhost:11434'), '/');
        $this->defaultModel = (string) config('services.ollama.model', 'qwen3:8b');
        $this->timeout = max(1, min(180, (int) config('services.ollama.timeout', 180)));
        $this->numCtx = (int) config('services.ollama.num_ctx', 8192);
        $this->temperature = (float) config('services.ollama.temperature', 0);
        $this->topP = (float) config('services.ollama.top_p', 0.90);
        $this->topK = (int) config('services.ollama.top_k', 20);
        $this->seed = (int) config('services.ollama.seed', 42);
        $this->numPredict = (int) config('services.ollama.num_predict', 2048);
        $this->promptVersion = (string) config('services.ollama.prompt_version', 'saras-eval-v1.0');
    }

    public function selectModel(?string $skillArea = null): string
    {
        return $this->defaultModel;
    }

    public function getPromptVersion(): string
    {
        return $this->promptVersion;
    }

    /**
     * Call Ollama /api/generate with deterministic options, JSON mode, and thinking disabled.
     */
    public function generate(string $model, string $prompt, bool $jsonFormat = true): array
    {
        if (!app()->environment('testing') || config('saras.allow_synthetic_ai_inference') !== true) {
            return ['success' => false, 'status' => 'unavailable', 'error' => 'AI evaluation is disabled.'];
        }

        $startedAt = microtime(true);

        try {
            $payload = [
                'model'   => $model,
                'prompt'  => $prompt,
                'stream'  => false,
                'think'   => false,
                'options' => [
                    'temperature' => $this->temperature,
                    'num_ctx'     => $this->numCtx,
                    'top_p'       => $this->topP,
                    'top_k'       => $this->topK,
                    'seed'        => $this->seed,
                    'num_predict' => $this->numPredict,
                ],
            ];

            if ($jsonFormat) {
                $payload['format'] = 'json';
            }

            $response = Http::timeout($this->timeout)
                ->preventStrayRequests()
                ->post("{$this->baseUrl}/api/generate", $payload);

            $elapsedMs = (int) round((microtime(true) - $startedAt) * 1000);

            if ($response->successful()) {
                $totalDurationNs = $response->json('total_duration');
                $durationMs = is_numeric($totalDurationNs) && $totalDurationNs > 0
                    ? (int) round(((float) $totalDurationNs) / 1_000_000)
                    : $elapsedMs;

                return [
                    'success'        => true,
                    'response'       => (string) $response->json('response', ''),
                    'model'          => $model,
                    'duration_ms'    => $durationMs,
                    'prompt_version' => $this->promptVersion,
                ];
            }

            Log::error('Ollama API error', ['status' => $response->status()]);
            return [
                'success'        => false,
                'status'         => 'failed',
                'error'          => 'Ollama API returned HTTP ' . $response->status(),
                'model'          => $model,
                'duration_ms'    => $elapsedMs,
                'prompt_version' => $this->promptVersion,
            ];
        } catch (\Throwable $e) {
            $elapsedMs = (int) round((microtime(true) - $startedAt) * 1000);
            Log::error('Ollama connection failed', ['exception' => $e::class]);
            return [
                'success'        => false,
                'status'         => 'unavailable',
                'error'          => 'Ollama request could not be completed.',
                'model'          => $model,
                'duration_ms'    => $elapsedMs,
                'prompt_version' => $this->promptVersion,
            ];
        }
    }

    /**
     * Generate evidence-grounded justification, feedback, and optional qualitative criterion proposals.
     *
     * Authoritative totals are always calculated by the backend; LLM arithmetic is never trusted.
     */
    public function evaluateEvidence(
        string $skillArea,
        array $verifiedCriteria,
        float $verifiedObjectiveSubtotal,
        float $maxScore,
        ?string $qualitativeContext = null,
        ?string $model = null
    ): array {
        $selectedModel = $model ?: $this->selectModel($skillArea);

        $qualitativeCriteria = array_values(array_filter(
            $verifiedCriteria,
            fn (array $c) => in_array($c['eval_type'] ?? 'deterministic', ['ai', 'hybrid'], true)
        ));

        $evidencePayload = [
            'skill_area'                  => $skillArea,
            'verified_objective_subtotal' => $verifiedObjectiveSubtotal,
            'maximum_score'               => $maxScore,
            'criteria'                    => array_map(fn (array $c) => [
                'criterion_code' => $c['criterion_code'] ?? $c['check_type'] ?? null,
                'criterion'      => $c['criterion'] ?? $c['check_type'] ?? '',
                'eval_type'      => $c['eval_type'] ?? 'deterministic',
                'status'         => $c['evaluation_status'] ?? $c['status'] ?? 'NEEDS_REVIEW',
                'awarded'        => $c['score'] ?? null,
                'maximum'        => $c['max_score'] ?? null,
                'evidence'       => $c['evidence'] ?? $c['details'] ?? [],
            ], $verifiedCriteria),
        ];

        if ($qualitativeContext !== null && trim($qualitativeContext) !== '') {
            $evidencePayload['qualitative_excerpt'] = mb_substr(trim($qualitativeContext), 0, 1500);
        }

        $schemaInstruction = empty($qualitativeCriteria)
            ? 'Return ONLY a JSON object with exactly two non-empty string fields: "justification" and "feedback".'
            : 'Return ONLY a JSON object with non-empty string fields "justification" and "feedback", plus "criterion_proposals" mapping each qualitative criterion_code to {"proposed_score": <number>, "rationale": "<string>"}.';

        $prompt = implode("\n", [
            "You are the SARAS AI assessment assistant for a practical {$skillArea} evaluation.",
            "All deterministic criterion checks and numerical subtotals below were verified by the backend.",
            "NEVER recalculate, replace, or invent deterministic scores or total scores.",
            "Refer ONLY to the supplied evidence. Do not invent unseen qualities, student intent, or unsupported praise.",
            "Explain unmet or unresolved rubric criteria accurately using the evidence and provide concise, actionable feedback.",
            $schemaInstruction,
            "",
            "Verified Evaluation Evidence:",
            json_encode($evidencePayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);

        $raw = $this->generate($selectedModel, $prompt, true);
        if (!$raw['success']) {
            return [
                'success'              => false,
                'status'               => $raw['status'] ?? 'unavailable',
                'model'                => $selectedModel,
                'prompt_version'       => $this->promptVersion,
                'duration_ms'          => $raw['duration_ms'] ?? null,
                'justification'        => null,
                'feedback'             => null,
                'criterion_proposals'  => [],
                'error'                => $raw['error'] ?? 'AI service unavailable.',
            ];
        }

        $validated = $this->validateEvidenceResponse($raw['response'], $qualitativeCriteria);
        if (!$validated['valid']) {
            return [
                'success'              => false,
                'status'               => 'failed',
                'model'                => $selectedModel,
                'prompt_version'       => $this->promptVersion,
                'duration_ms'          => $raw['duration_ms'] ?? null,
                'justification'        => null,
                'feedback'             => null,
                'criterion_proposals'  => [],
                'error'                => $validated['error'],
            ];
        }

        return [
            'success'              => true,
            'status'               => 'completed',
            'model'                => $selectedModel,
            'prompt_version'       => $this->promptVersion,
            'duration_ms'          => $raw['duration_ms'] ?? null,
            'justification'        => $validated['justification'],
            'feedback'             => $validated['feedback'],
            'criterion_proposals'  => $validated['criterion_proposals'],
            'error'                => null,
        ];
    }

    /**
     * Validate structured JSON output from the model and enforce rubric bounds on qualitative proposals.
     */
    public function validateEvidenceResponse(string $rawResponse, array $qualitativeCriteria = []): array
    {
        $decoded = json_decode(trim($rawResponse), true);
        if (!is_array($decoded)) {
            if (preg_match('/\{.*\}/s', $rawResponse, $matches)) {
                $decoded = json_decode($matches[0], true);
            }
        }

        if (!is_array($decoded)) {
            return ['valid' => false, 'error' => 'Model response is not valid JSON.'];
        }

        $justification = $decoded['justification'] ?? null;
        $feedback = $decoded['feedback'] ?? null;

        if (!is_string($justification) || trim($justification) === '' || !is_string($feedback) || trim($feedback) === '') {
            return [
                'valid' => false,
                'error' => 'Model JSON response must contain non-empty string fields "justification" and "feedback".',
            ];
        }

        $allowedKeys = empty($qualitativeCriteria)
            ? ['justification', 'feedback']
            : ['justification', 'feedback', 'criterion_proposals'];

        $unexpectedKeys = array_diff(array_keys($decoded), $allowedKeys);
        if (!empty($unexpectedKeys)) {
            return [
                'valid' => false,
                'error' => 'Model JSON response contained unexpected fields: ' . implode(', ', $unexpectedKeys),
            ];
        }

        $proposals = [];
        if (!empty($qualitativeCriteria) && isset($decoded['criterion_proposals'])) {
            if (!is_array($decoded['criterion_proposals'])) {
                return [
                    'valid' => false,
                    'error' => 'Field "criterion_proposals" must be a JSON object.',
                ];
            }

            $criteriaByCode = [];
            foreach ($qualitativeCriteria as $c) {
                $code = (string) ($c['criterion_code'] ?? $c['check_type'] ?? '');
                if ($code !== '') {
                    $criteriaByCode[$code] = $c;
                }
            }

            foreach ($decoded['criterion_proposals'] as $code => $proposal) {
                if (!isset($criteriaByCode[$code])) {
                    // Unknown or non-qualitative criterion proposals are ignored
                    continue;
                }

                if (!is_array($proposal)) {
                    continue;
                }

                $maxAllowed = (float) ($criteriaByCode[$code]['ai_max_points'] ?? $criteriaByCode[$code]['max_score'] ?? 0.0);
                $proposedScore = $proposal['proposed_score'] ?? null;
                if (!is_numeric($proposedScore) || !is_finite((float) $proposedScore)) {
                    continue;
                }

                $scoreVal = (float) $proposedScore;
                if ($scoreVal < 0.0 || $scoreVal > $maxAllowed) {
                    // Out-of-bounds proposals are rejected; criterion remains NEEDS_REVIEW for faculty adjudication
                    continue;
                }

                $rationale = $proposal['rationale'] ?? null;
                if (!is_string($rationale) || trim($rationale) === '') {
                    return [
                        'valid' => false,
                        'error' => "Proposal for criterion '{$code}' requires a non-empty string rationale grounded in evidence.",
                    ];
                }

                $proposals[$code] = [
                    'proposed_score' => round($scoreVal, 2),
                    'rationale'      => trim($rationale),
                ];
            }
        }

        return [
            'valid'               => true,
            'justification'       => trim($justification),
            'feedback'            => trim($feedback),
            'criterion_proposals' => $proposals,
        ];
    }

    public function parseJsonResponse(string $response): array
    {
        $decoded = json_decode(trim($response), true);
        if (!is_array($decoded) && preg_match('/\{.*\}/s', $response, $matches)) {
            $decoded = json_decode($matches[0], true);
        }

        if (is_array($decoded)) {
            return $decoded;
        }

        return [
            'score'            => null,
            'confidence'       => null,
            'justification'    => null,
            'feedback'         => null,
            'rubric_breakdown' => null,
            'parse_error'      => true,
        ];
    }

    public function isAvailable(): bool
    {
        try {
            $response = Http::timeout(5)->get("{$this->baseUrl}/api/tags");
            return $response->successful();
        } catch (\Throwable $e) {
            return false;
        }
    }

    public function listModels(): array
    {
        try {
            $response = Http::timeout(10)->get("{$this->baseUrl}/api/tags");
            if ($response->successful()) {
                return $response->json('models', []);
            }
        } catch (\Throwable $e) {
            Log::error('Failed to list Ollama models', ['error' => $e->getMessage()]);
        }
        return [];
    }

    /**
     * Backward-compatible wrapper that delegates to evaluateEvidence and never fabricates fallback scores.
     */
    public function assess(string $skillArea, string $fileContent, string $checkSummary, ?string $model = null): array
    {
        $syntheticCriteria = [
            [
                'criterion_code'    => 'SUMMARY',
                'criterion'         => 'Deterministic Check Summary',
                'eval_type'         => 'deterministic',
                'evaluation_status' => 'MET',
                'score'             => 0,
                'max_score'         => 0,
                'evidence'          => ['summary' => $checkSummary],
            ],
        ];

        $eval = $this->evaluateEvidence($skillArea, $syntheticCriteria, 0.0, 20.0, $fileContent, $model);

        return [
            'success'          => $eval['success'],
            'status'           => $eval['status'],
            'score'            => null,
            'justification'    => $eval['justification'],
            'feedback'         => $eval['feedback'],
            'confidence'       => null,
            'rubric_breakdown' => null,
            'duration_ms'      => $eval['duration_ms'],
            'prompt_version'   => $eval['prompt_version'],
            'error'            => $eval['error'],
        ];
    }
}
