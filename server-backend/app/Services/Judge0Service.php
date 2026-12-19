<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Judge0Service
 *
 * Handles code execution via the Judge0 API.
 * Supports multiple programming languages and dynamic input/output test suites.
 *
 * Judge0 Language IDs:
 *   62 = Java (OpenJDK 13/17)
 *   71 = Python (3.8.1)
 *   54 = C++ (GCC 9.2.0)
 *   51 = C# (Mono 6.6.0.161)
 *   63 = JavaScript (Node.js 12.14.0)
 *   74 = TypeScript (3.7.4)
 */
class Judge0Service
{
    protected const ALLOWED_LIVE_HOSTS = [
        'localhost',
        '127.0.0.1',
        '::1',
        'judge0',
        'host.docker.internal',
    ];

    protected string $baseUrl;
    protected ?string $apiKey;
    protected int $timeout;
    protected float $cpuTimeLimit;
    protected float $wallTimeLimit;
    protected int $memoryLimit;
    protected int $maxProcesses;
    protected int $maxFileSize;
    protected array $allowedLanguages;

    protected array $canonicalLanguageAliases = [
        'python'  => 'python',
        'python3' => 'python',
        'py'      => 'python',
        'java'    => 'java',
        'c'       => 'c',
    ];

    protected array $languageMap = [
        'c'          => 50,
        'java'       => 62,
        'python'     => 71,
        'python3'    => 71,
        'py'         => 71,
    ];

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.judge0.url', 'http://localhost:2358'), '/');
        $this->apiKey  = config('services.judge0.api_key');
        $this->timeout = max(1, min(60, (int) config('services.judge0.timeout', 20)));
        $this->cpuTimeLimit = max(0.5, min(15.0, (float) config('services.judge0.cpu_time_limit', 5.0)));
        $this->wallTimeLimit = max(1.0, min(30.0, (float) config('services.judge0.wall_time_limit', 10.0)));
        $this->memoryLimit = max(16384, min(1048576, (int) config('services.judge0.memory_limit', 512000)));
        $this->maxProcesses = max(1, min(128, (int) config('services.judge0.max_processes_and_or_threads', 64)));
        $this->maxFileSize = max(64, min(8192, (int) config('services.judge0.max_file_size', 1024)));
        $configuredAllowed = config('services.judge0.allowed_languages', ['python', 'java', 'c']);
        $this->allowedLanguages = array_values(array_unique(array_map(
            fn ($lang) => strtolower(trim((string) $lang)),
            is_array($configuredAllowed) ? $configuredAllowed : ['python', 'java', 'c']
        )));
    }

    public function isExecutionEnabled(): bool
    {
        return app()->environment('testing') && config('saras.allow_synthetic_sandbox_execution') === true;
    }

    protected function isLiveHttpEnabled(): bool
    {
        if (!$this->isExecutionEnabled() || config('saras.allow_live_synthetic_sandbox_http') !== true) {
            return false;
        }

        $parts = parse_url($this->baseUrl);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower(trim((string) ($parts['host'] ?? ''), '[]'));

        return in_array($scheme, ['http', 'https'], true)
            && in_array($host, self::ALLOWED_LIVE_HOSTS, true);
    }

    protected function resolveAllowedLanguageId(string $language): ?int
    {
        $normalized = strtolower(trim($language));
        $canonical = $this->canonicalLanguageAliases[$normalized] ?? null;
        if ($canonical === null || !in_array($canonical, $this->allowedLanguages, true)) {
            return null;
        }

        return $this->languageMap[$canonical] ?? null;
    }

    /**
     * Submit code for execution and wait for result.
     */
    public function execute(string $sourceCode, string $language, string $stdin = ''): array
    {
        if (!$this->isExecutionEnabled()) {
            return ['success' => false, 'error' => 'Judge0 execution is disabled.'];
        }

        $languageId = $this->resolveAllowedLanguageId($language);
        if ($languageId === null) {
            return ['success' => false, 'error' => 'Unsupported programming language.'];
        }

        try {
            $headers = ['Content-Type' => 'application/json'];
            if ($this->apiKey) {
                $headers['X-Auth-Token'] = $this->apiKey;
            }

            $client = Http::withHeaders($headers)->timeout($this->timeout);
            if (!$this->isLiveHttpEnabled()) {
                $client->preventStrayRequests();
            }

            $submitResponse = $client->post("{$this->baseUrl}/submissions?base64_encoded=false&wait=true", [
                'source_code'                  => $sourceCode,
                'language_id'                  => $languageId,
                'stdin'                        => $stdin,
                'cpu_time_limit'               => $this->cpuTimeLimit,
                'wall_time_limit'              => $this->wallTimeLimit,
                'memory_limit'                 => $this->memoryLimit,
                'max_processes_and_or_threads' => $this->maxProcesses,
                'max_file_size'                => $this->maxFileSize,
                'enable_network'               => false,
            ]);

            if (!$submitResponse->successful()) {
                Log::warning('Judge0 submission HTTP error', ['status' => $submitResponse->status()]);
                return [
                    'success' => false,
                    'error'   => 'Judge0 submission failed: HTTP ' . $submitResponse->status(),
                ];
            }

            $result = $submitResponse->json();
            if (!is_array($result)) {
                return ['success' => false, 'error' => 'Judge0 returned a malformed response.'];
            }

            return [
                'success'        => true,
                'stdout'         => $result['stdout'] ?? '',
                'stderr'         => $result['stderr'] ?? '',
                'compile_output' => $result['compile_output'] ?? '',
                'status'         => $result['status']['description'] ?? 'Unknown',
                'status_id'      => $result['status']['id'] ?? 0,
                'time'           => $result['time'] ?? null,
                'memory'         => $result['memory'] ?? null,
                'exit_code'      => $result['exit_code'] ?? null,
            'message'        => $result['message'] ?? null,
            ];
        } catch (\Throwable $e) {
            Log::warning('Judge0 execution failed', ['exception' => $e::class]);
            return ['success' => false, 'error' => 'Judge0 request could not be completed.'];
        }
    }

    /**
     * Run multiple test cases against the submitted source code.
     *
     * @param string $sourceCode
     * @param string $language
     * @param array $testCases Array of ['id' => 1, 'input' => '...', 'expected_output' => '...', 'points' => 10, 'is_hidden' => false]
     * @return array
     */
    public function runTestCases(string $sourceCode, string $language, array $testCases): array
    {
        if (empty($testCases)) {
            $exec = $this->execute($sourceCode, $language);
            $sandboxOffline = !$exec['success'];
            $passed = $exec['success'] && ($exec['status_id'] ?? 0) === 3;
            return [
                'total_tests'     => 1,
                'passed_tests'    => $passed ? 1 : 0,
                'pass_rate'       => $passed ? 100.0 : 0.0,
                'total_points'    => 10.0,
                'earned_points'   => $passed ? 10.0 : 0.0,
                'sandbox_offline' => $sandboxOffline,
                'results'         => [
                    [
                        'test_case_id'    => null,
                        'description'     => 'Default execution validation',
                        'passed'          => $passed,
                        'status'          => $sandboxOffline
                            ? 'Not Executed (Sandbox Offline)'
                            : ($exec['status'] ?? ($passed ? 'Accepted' : 'Failed')),
                        'execution_time'  => $exec['time'] ?? null,
                        'actual_output'   => $sandboxOffline
                            ? 'Test not run: execution sandbox offline; runtime test cases require the sandbox'
                            : ($exec['stdout'] ?? ''),
                        'expected_output' => '',
                        'stderr'          => $exec['stderr'] ?? '',
                        'is_hidden'       => false,
                    ]
                ]
            ];
        }

        $results = [];
        $passedTests = 0;
        $totalPoints = 0;
        $earnedPoints = 0;
        $sandboxOffline = false;

        foreach ($testCases as $index => $tc) {
            $input = $tc['input'] ?? '';
            $expected = trim(str_replace(["\r\n", "\r"], "\n", (string)($tc['expected_output'] ?? '')));
            $points = (float)($tc['points'] ?? 10.0);
            $isHidden = (bool)($tc['is_hidden'] ?? false);
            $desc = $tc['description'] ?? ("Test Case " . ($index + 1));
            $totalPoints += $points;

            $exec = $this->execute($sourceCode, $language, $input);

            if ($exec['success']) {
                $actual = trim(str_replace(["\r\n", "\r"], "\n", (string)($exec['stdout'] ?? '')));
                $passed = ($actual === $expected) && (($exec['status_id'] ?? 0) === 3 || empty($exec['stderr']));

                if ($passed) {
                    $passedTests++;
                    $earnedPoints += $points;
                }

                $results[] = [
                    'test_case_id'    => $tc['id'] ?? ($index + 1),
                    'description'     => $desc,
                    'passed'          => $passed,
                    'status'          => $passed ? 'Passed' : ($exec['status'] ?? 'Wrong Output'),
                    'execution_time'  => $exec['time'] ?? '0.01s',
                    'memory'          => $exec['memory'] ?? null,
                    'input'           => $isHidden ? '[Hidden Test Input]' : $input,
                    'expected_output' => $isHidden ? '[Hidden]' : $expected,
                    'actual_output'   => $isHidden && !$passed ? '[Hidden - Mismatch]' : $actual,
                    'stderr'          => $exec['stderr'] ?? '',
                    'is_hidden'       => $isHidden,
                    'points'          => $points,
                    'earned_points'   => $passed ? $points : 0,
                ];
            } else {
                // Sandbox unavailability must never produce a passing functional test result.
                $sandboxOffline = true;

                $results[] = [
                    'test_case_id'    => $tc['id'] ?? ($index + 1),
                    'description'     => $desc,
                    'passed'          => false,
                    'status'          => 'Not Executed (Sandbox Offline)',
                    'execution_time'  => null,
                    'input'           => $isHidden ? '[Hidden]' : $input,
                    'expected_output' => $isHidden ? '[Hidden]' : $expected,
                    'actual_output'   => 'Test not run: execution sandbox offline; runtime test cases require the sandbox',
                    'stderr'          => '',
                    'is_hidden'       => $isHidden,
                    'points'          => $points,
                    'earned_points'   => 0.0,
                ];
            }
        }

        $totalCount = count($testCases);
        $passRate = $totalCount > 0 ? round(($passedTests / $totalCount) * 100, 1) : 0;

        return [
            'total_tests'     => $totalCount,
            'passed_tests'    => $passedTests,
            'pass_rate'       => $passRate,
            'total_points'    => $totalPoints,
            'earned_points'   => (float) $earnedPoints,
            'sandbox_offline' => $sandboxOffline,
            'results'         => $results,
        ];
    }

    /**
     * Detect programming language from file extension.
     */
    public function detectLanguage(string $filename): string
    {
        $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        return match ($ext) {
            'java'             => 'java',
            'py'               => 'python',
            'cpp', 'cc', 'cxx' => 'cpp',
            'c'                => 'c',
            'cs'               => 'csharp',
            'js'               => 'javascript',
            'ts'               => 'typescript',
            default            => 'python',
        };
    }

    /**
     * Check if Judge0 is available.
     */
    public function isAvailable(): bool
    {
        if (!$this->isExecutionEnabled()) {
            return false;
        }

        try {
            $client = Http::timeout(3);
            if (!$this->isLiveHttpEnabled()) {
                $client->preventStrayRequests();
            }
            $response = $client->get("{$this->baseUrl}/languages");
            return $response->successful();
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Host-side syntax checking is permanently disabled under SARAS security policy.
     * Untrusted student source code must never be passed to host toolchains or compilers.
     */
    public function localSyntaxCheck(string $sourceCode, string $language): array
    {
        Log::warning('Blocked attempt to run host localSyntaxCheck; isolated Judge0 sandbox is required.', [
            'language' => strtolower($language),
        ]);

        return [
            'available'       => false,
            'passed'          => null,
            'sandbox_offline' => true,
            'status'          => 'Host execution disabled',
            'message'         => 'Host toolchain syntax execution is disabled; an isolated Judge0 sandbox is required',
        ];
    }

    /**
     * Validate code syntax strictly inside the isolated Judge0 sandbox.
     * When the sandbox is offline, fail closed with ERROR / passed = null (never execute on host).
     */
    public function validateSyntax(string $sourceCode, string $language): array
    {
        $result = $this->execute($sourceCode, $language, '');

        if (!$result['success']) {
            return [
                'passed'          => null,
                'sandbox_offline' => true,
                'status'          => 'ERROR',
                'message'         => 'Programming execution sandbox offline; syntax could not be verified in an isolated environment',
                'error'           => $result['error'] ?? 'Judge0 unavailable',
            ];
        }

        $statusId = $result['status_id'] ?? 0;
        $passed = in_array($statusId, [3, 4], true); // 3=Accepted, 4=Wrong Answer (compiled and ran)

        return [
            'passed'          => $passed,
            'sandbox_offline' => false,
            'status'          => $result['status'] ?? 'Unknown',
            'message'         => $passed ? 'Syntax compiled successfully' : ($result['compile_output'] ?: $result['stderr']),
            'compile_output'  => $result['compile_output'] ?? '',
            'stderr'          => $result['stderr'] ?? '',
        ];
    }
}
