<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Judge0Service
 *
 * Handles code execution via the Judge0 API.
 * Supports multiple programming languages for the Programming skill area.
 *
 * Judge0 Language IDs (commonly used):
 *   62 = Java
 *   71 = Python 3
 *   54 = C++
 *   51 = C#
 *   63 = JavaScript (Node.js)
 *   74 = TypeScript
 */
class Judge0Service
{
    protected string $baseUrl;
    protected ?string $apiKey;

    // Language ID map
    protected array $languageMap = [
        'java'       => 62,
        'python'     => 71,
        'python3'    => 71,
        'cpp'        => 54,
        'c++'        => 54,
        'csharp'     => 51,
        'c#'         => 51,
        'javascript' => 63,
        'js'         => 63,
        'typescript' => 74,
        'ts'         => 74,
    ];

    public function __construct()
    {
        $this->baseUrl = config('services.judge0.url', 'https://judge0-ce.p.rapidapi.com');
        $this->apiKey  = config('services.judge0.api_key');
    }

    /**
     * Submit code for execution and wait for result.
     */
    public function execute(string $sourceCode, string $language, string $stdin = ''): array
    {
        $languageId = $this->languageMap[strtolower($language)] ?? 71;

        try {
            $headers = ['Content-Type' => 'application/json'];
            if ($this->apiKey) {
                $headers['X-RapidAPI-Key']  = $this->apiKey;
                $headers['X-RapidAPI-Host'] = 'judge0-ce.p.rapidapi.com';
            }

            // Submit
            $submitResponse = Http::withHeaders($headers)
                ->timeout(30)
                ->post("{$this->baseUrl}/submissions?base64_encoded=false&wait=true", [
                    'source_code' => $sourceCode,
                    'language_id' => $languageId,
                    'stdin'       => $stdin,
                ]);

            if (!$submitResponse->successful()) {
                return [
                    'success' => false,
                    'error'   => 'Judge0 submission failed: ' . $submitResponse->status(),
                ];
            }

            $result = $submitResponse->json();

            return [
                'success'     => true,
                'stdout'      => $result['stdout'] ?? '',
                'stderr'      => $result['stderr'] ?? '',
                'compile_output' => $result['compile_output'] ?? '',
                'status'      => $result['status']['description'] ?? 'Unknown',
                'status_id'   => $result['status']['id'] ?? 0,
                'time'        => $result['time'] ?? null,
                'memory'      => $result['memory'] ?? null,
                'exit_code'   => $result['exit_code'] ?? null,
            ];
        } catch (\Exception $e) {
            Log::error('Judge0 execution failed', ['error' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Judge0 unavailable: ' . $e->getMessage()];
        }
    }

    /**
     * Detect programming language from file extension.
     */
    public function detectLanguage(string $filename): string
    {
        $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        return match ($ext) {
            'java'  => 'java',
            'py'    => 'python3',
            'cpp', 'cc', 'cxx' => 'cpp',
            'cs'    => 'csharp',
            'js'    => 'javascript',
            'ts'    => 'typescript',
            default => 'python3',
        };
    }

    /**
     * Check if Judge0 is available.
     */
    public function isAvailable(): bool
    {
        try {
            $response = Http::timeout(5)->get("{$this->baseUrl}/languages");
            return $response->successful();
        } catch (\Exception $e) {
            return false;
        }
    }

    /**
     * Validate code syntax without executing (compile only).
     */
    public function validateSyntax(string $sourceCode, string $language): array
    {
        $result = $this->execute($sourceCode, $language, '');

        if (!$result['success']) {
            return $result;
        }

        $statusId = $result['status_id'];

        // Status IDs: 1=In Queue, 2=Processing, 3=Accepted, 4=Wrong Answer,
        //             5=Time Limit, 6=Compilation Error, 7-12=Runtime Errors
        return [
            'success'        => $statusId === 3,
            'status'         => $result['status'],
            'compile_output' => $result['compile_output'],
            'stderr'         => $result['stderr'],
        ];
    }
}
