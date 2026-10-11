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
    protected string $baseUrl;
    protected ?string $apiKey;

    protected array $languageMap = [
        'c'          => 50,
        'java'       => 62,
        'python'     => 71,
        'python3'    => 71,
        'py'         => 71,
        'cpp'        => 54,
        'c++'        => 54,
        'csharp'     => 51,
        'c#'         => 51,
        'cs'         => 51,
        'javascript' => 63,
        'js'         => 63,
        'typescript' => 74,
        'ts'         => 74,
    ];

    /** Cached results of probing the host for local syntax-check toolchains. */
    protected array $binaryCache = [];

    /**
     * Compile/parse-only local checkers per language, used when the Judge0
     * sandbox is unreachable. Student code is never executed locally.
     */
    protected array $syntaxCheckers = [
        'python' => [
            'suffix'  => 'py',
            'label'   => 'Python',
            'probes'  => [['python3', 'Python'], ['python', 'Python']],
            'command' => '{bin} -m py_compile {file}',
        ],
        'javascript' => [
            'suffix'  => 'js',
            'label'   => 'Node.js',
            'probes'  => [['node', 'v']],
            'command' => '{bin} --check {file}',
        ],
        'java' => [
            'suffix'  => 'java',
            'label'   => 'Java',
            'probes'  => [['javac', 'javac']],
            'command' => '{bin} -d {dir} {file}',
        ],
        'c' => [
            'suffix'  => 'c',
            'label'   => 'GCC',
            'probes'  => [['gcc', 'gcc']],
            'command' => '{bin} -fsyntax-only {file}',
        ],
        'cpp' => [
            'suffix'  => 'cpp',
            'label'   => 'G++',
            'probes'  => [['g++', 'g++']],
            'command' => '{bin} -fsyntax-only {file}',
        ],
        'typescript' => [
            'suffix'  => 'ts',
            'label'   => 'TypeScript',
            'probes'  => [['tsc', 'Version']],
            'command' => '{bin} --noEmit {file}',
        ],
    ];

    public function __construct()
    {
        $this->baseUrl = (string) config('services.judge0.url', 'http://localhost:2358');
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

            $submitResponse = Http::withHeaders($headers)
                ->timeout(20)
                ->post("{$this->baseUrl}/submissions?base64_encoded=false&wait=true", [
                    'source_code' => $sourceCode,
                    'language_id' => $languageId,
                    'stdin'       => $stdin,
                ]);

            if (!$submitResponse->successful()) {
                return [
                    'success' => false,
                    'error'   => 'Judge0 submission failed: HTTP ' . $submitResponse->status(),
                ];
            }

            $result = $submitResponse->json();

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
            ];
        } catch (\Exception $e) {
            Log::warning('Judge0 execution failed: ' . $e->getMessage());
            return ['success' => false, 'error' => 'Judge0 unavailable: ' . $e->getMessage()];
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
            // Default execution check if no test cases defined
            $exec = $this->execute($sourceCode, $language);
            $passed = $exec['success'] && ($exec['status_id'] ?? 0) === 3;
            return [
                'total_tests'   => 1,
                'passed_tests'  => $passed ? 1 : 0,
                'pass_rate'     => $passed ? 100.0 : 0.0,
                'total_points'  => 10.0,
                'earned_points' => $passed ? 10.0 : 0.0,
                'results'       => [
                    [
                        'test_case_id'    => null,
                        'description'     => 'Default execution validation',
                        'passed'          => $passed,
                        'status'          => $exec['status'] ?? ($passed ? 'Accepted' : 'Failed'),
                        'execution_time'  => $exec['time'] ?? null,
                        'actual_output'   => $exec['stdout'] ?? '',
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
        $localSyntax = null;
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
                // Judge0 unreachable: the first case becomes a real local syntax
                // check; the rest are honestly reported as never executed.
                $sandboxOffline = true;
                if ($localSyntax === null) {
                    $localSyntax = $this->localSyntaxCheck($sourceCode, $language);
                }

                $isSyntaxRepresentative = $index === 0;
                $passed = $isSyntaxRepresentative && $localSyntax['passed'];

                if ($passed) {
                    $passedTests++;
                    $earnedPoints += $points;
                }

                $results[] = [
                    'test_case_id'    => $tc['id'] ?? ($index + 1),
                    'description'     => $desc,
                    'passed'          => $passed,
                    'status'          => $isSyntaxRepresentative
                        ? ($localSyntax['passed'] ? 'Syntax Check Passed (Sandbox Offline)' : 'Syntax Check Failed (Sandbox Offline)')
                        : 'Not Executed (Sandbox Offline)',
                    'execution_time'  => null,
                    'input'           => $isHidden ? '[Hidden]' : $input,
                    'expected_output' => $isHidden ? '[Hidden]' : $expected,
                    'actual_output'   => $isSyntaxRepresentative
                        ? ($localSyntax['message'] !== '' ? $localSyntax['message'] : 'Syntax check completed locally')
                        : 'Test not run: execution sandbox offline; runtime test cases require the sandbox',
                    'stderr'          => '',
                    'is_hidden'       => $isHidden,
                    'points'          => $points,
                    'earned_points'   => $passed ? $points : 0,
                ];
            }
        }

        $totalCount = count($testCases);
        $passRate = $totalCount > 0 ? round(($passedTests / $totalCount) * 100, 1) : 0;

        return [
            'total_tests'   => $totalCount,
            'passed_tests'  => $passedTests,
            'pass_rate'     => $passRate,
            'total_points'  => $totalPoints,
            'earned_points' => (float) $earnedPoints,
            'sandbox_offline' => $sandboxOffline,
            'results'       => $results,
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
        try {
            $response = Http::timeout(3)->get("{$this->baseUrl}/languages");
            return $response->successful();
        } catch (\Exception $e) {
            return false;
        }
    }

    /**
     * Local compile/parse-only syntax check, used when the Judge0 sandbox is
     * unreachable. Never executes the code — only the language's checker runs.
     */
    public function localSyntaxCheck(string $sourceCode, string $language): array
    {
        $normalized = match (strtolower($language)) {
            'py', 'python3' => 'python',
            'js'            => 'javascript',
            'ts'            => 'typescript',
            'c++'           => 'cpp',
            'c#', 'cs'      => 'csharp',
            default         => strtolower($language),
        };

        $checker = $this->syntaxCheckers[$normalized] ?? null;

        if ($checker === null) {
            return [
                'available' => false,
                'passed'    => false,
                'status'    => 'No local checker',
                'message'   => "No local syntax checker for {$normalized}",
            ];
        }

        $binary = null;
        foreach ($checker['probes'] as [$probe, $expectOutput]) {
            $binary = $this->probeBinary($probe, $expectOutput);
            if ($binary !== null) {
                break;
            }
        }

        if ($binary === null) {
            return [
                'available' => false,
                'passed'    => false,
                'status'    => 'Toolchain missing',
                'message'   => "Sandbox offline and no local {$checker['label']} toolchain found; syntax could not be verified",
            ];
        }

        $tempDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_syntax_' . uniqid();
        if (!mkdir($tempDir, 0700, true)) {
            return [
                'available' => true,
                'passed'    => false,
                'status'    => 'Check failed',
                'message'   => 'Could not create a temporary directory for the syntax check',
            ];
        }

        // javac requires public classes to live in a file named after the class.
        $className = 'Source';
        if ($normalized === 'java' && preg_match('/\bpublic\s+(?:final\s+|abstract\s+|sealed\s+|non-sealed\s+|static\s+)*class\s+([A-Za-z_]\w*)/', $sourceCode, $m)) {
            $className = $m[1];
        }
        $file = $tempDir . DIRECTORY_SEPARATOR . $className . '.' . $checker['suffix'];
        file_put_contents($file, $sourceCode);

        $command = str_replace(
            ['{bin}', '{file}', '{dir}'],
            [escapeshellarg($binary), escapeshellarg($file), escapeshellarg($tempDir)],
            $checker['command']
        );

        $output = [];
        $exitCode = 1;
        @exec($command . ' 2>&1', $output, $exitCode);

        $this->removeTempDir($tempDir);

        $message = trim(implode("\n", $output));

        return [
            'available' => true,
            'passed'    => $exitCode === 0,
            'status'    => $exitCode === 0 ? 'Local syntax check passed' : 'Local syntax check failed',
            'message'   => $exitCode === 0
                ? "Syntax verified locally with {$checker['label']}"
                : (mb_substr($message, 0, 1000) ?: 'Syntax error detected'),
        ];
    }

    /**
     * Probe once for a local toolchain binary: it must exit cleanly on
     * --version and print the expected identifying token.
     */
    protected function probeBinary(string $binary, string $expectOutput): ?string
    {
        if (array_key_exists($binary, $this->binaryCache)) {
            return $this->binaryCache[$binary];
        }

        $output = [];
        $exitCode = 1;
        @exec($binary . ' --version 2>&1', $output, $exitCode);
        $found = $exitCode === 0 && stripos(implode("\n", $output), $expectOutput) !== false;

        return $this->binaryCache[$binary] = $found ? $binary : null;
    }

    /**
     * Remove the temporary syntax-check directory (including nested
     * __pycache__ dirs created by py_compile).
     */
    protected function removeTempDir(string $dir): void
    {
        foreach (glob($dir . '/*') ?: [] as $entry) {
            if (is_dir($entry)) {
                foreach (glob($entry . '/*') ?: [] as $nested) {
                    @unlink($nested);
                }
                @rmdir($entry);
            } else {
                @unlink($entry);
            }
        }
        @rmdir($dir);
    }

    /**
     * Validate code syntax without executing (compile only).
     */
    public function validateSyntax(string $sourceCode, string $language): array
    {
        $result = $this->execute($sourceCode, $language, '');

        if (!$result['success']) {
            $local = $this->localSyntaxCheck($sourceCode, $language);
            return [
                'passed'      => $local['passed'],
                'status'      => $local['available'] ? 'Local syntax check' : 'Unverifiable',
                'message'     => $local['available']
                    ? $local['message']
                    : 'Sandbox offline and no local toolchain available; syntax could not be verified',
                'local_check' => $local,
            ];
        }

        $statusId = $result['status_id'] ?? 0;
        $passed = in_array($statusId, [3, 4]); // 3=Accepted, 4=Wrong Answer (which means it compiled and ran!)

        return [
            'passed'         => $passed,
            'status'         => $result['status'] ?? 'Unknown',
            'message'        => $passed ? 'Syntax compiled successfully' : ($result['compile_output'] ?: $result['stderr']),
            'compile_output' => $result['compile_output'] ?? '',
            'stderr'         => $result['stderr'] ?? '',
        ];
    }
}
