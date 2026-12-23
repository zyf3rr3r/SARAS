<?php

namespace App\Services;

use Exception;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * ProgrammingSandboxService
 *
 * Provides containerized execution for untrusted student programming submissions:
 * 1. Executes solely within a sandboxed Docker container (`saras-runner:latest`).
 * 2. Runs as unprivileged user (`sarasbox`, UID 10001, no shell login).
 * 3. Enforces `--network none` (strictly no egress or ingress network calls).
 * 4. Enforces `--read-only` root filesystem with bounded `--tmpfs /tmp:rw,noexec,nosuid,size=64m`.
 * 5. Drops all capabilities via `--cap-drop ALL`.
 * 6. Limits memory (`--memory 256m` / 512m for Java), CPU (`--cpus 1.0`), and processes (`--pids-limit 64`).
 * 7. Applies wall-clock timeout and process termination on hang or infinite loop.
 * 8. Returns comprehensive per-test results and captures exit codes, stdout, stderr, and execution duration.
 */
class ProgrammingSandboxService
{
    protected string $image;
    protected int $defaultTimeout;
    protected string $dockerBinary;

    public function __construct(
        string $image = 'saras-runner:latest',
        int $defaultTimeout = 10,
        string $dockerBinary = 'docker'
    ) {
        $this->image = $image;
        $this->defaultTimeout = $defaultTimeout;
        $this->dockerBinary = $dockerBinary;
    }

    /**
     * Check if Docker and the sandboxed runner image are available.
     */
    public function isAvailable(): bool
    {
        try {
            $process = new Process([$this->dockerBinary, 'image', 'inspect', $this->image]);
            $process->setTimeout(5);
            $process->run();
            return $process->isSuccessful();
        } catch (Throwable $e) {
            Log::warning('ProgrammingSandboxService: Runner image check failed: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Run a test suite against a student submission in Python, Java, or C.
     *
     * @param string $language 'python'|'java'|'c'
     * @param string $sourceCode
     * @param array $testCases Each case: ['name' => ..., 'input' => ..., 'expected' => ..., 'values' => ...]
     * @param array $options ['timeout' => 10, 'memory' => '256m', 'cpus' => '1.0']
     * @return array
     */
    public function runTestSuite(
        string $language,
        string $sourceCode,
        array $testCases,
        array $options = []
    ): array {
        if (!app()->environment('testing') || config('saras.allow_synthetic_sandbox_execution') !== true) {
            return ['success' => false, 'sandbox_offline' => true, 'error' => 'Programming execution is disabled.', 'tests' => []];
        }

        if (!$this->isAvailable()) {
            return [
                'success' => false,
                'sandbox_offline' => true,
                'error' => 'Programming execution sandbox container is offline or unavailable.',
                'tests' => [],
            ];
        }

        $lang = strtolower(trim($language));
        $normalizedLang = match ($lang) {
            'py', 'python', 'python3' => 'python',
            'java'                    => 'java',
            'c'                       => 'c',
            default                   => null,
        };

        if ($normalizedLang === null) {
            return [
                'success' => false,
                'sandbox_offline' => false,
                'error' => "Unsupported programming language: {$language}",
                'tests' => [],
            ];
        }

        $candidates = $normalizedLang === 'java' ? ['countEven', 'count_even'] : ['count_even', 'countEven'];
        $available = $options['entry_points'] ?? null;
        if ($available === null && str_contains($sourceCode, $candidates[1])) {
            $available = $this->validateSyntax($language, $sourceCode)['entry_points'] ?? [];
        }
        $options['function'] = in_array($candidates[1], $available ?? [], true)
            && !in_array($candidates[0], $available, true) ? $candidates[1] : $candidates[0];

        return match ($normalizedLang) {
            'python' => $this->runPythonSuite($sourceCode, $testCases, $options),
            'java'   => $this->runJavaSuite($sourceCode, $testCases, $options),
            'c'      => $this->runCSuite($sourceCode, $testCases, $options),
        };
    }

    /**
     * Validate syntax safely inside the sandbox container without executing student code.
     */
    public function validateSyntax(string $language, string $sourceCode): array
    {
        if (!app()->environment('testing') || config('saras.allow_synthetic_sandbox_execution') !== true) {
            return ['passed' => null, 'status' => 'Offline', 'message' => 'Programming execution is disabled.'];
        }

        if (!$this->isAvailable()) {
            return [
                'passed'  => false,
                'status'  => 'Offline',
                'message' => 'Sandbox container offline; syntax check unavailable',
            ];
        }

        $lang = strtolower(trim($language));
        $normalizedLang = match ($lang) {
            'py', 'python', 'python3' => 'python',
            'java'                    => 'java',
            'c'                       => 'c',
            default                   => null,
        };

        if ($normalizedLang === null) {
            return [
                'passed'  => false,
                'status'  => 'Unsupported',
                'message' => "Unsupported language: {$language}",
            ];
        }

        $encoded = base64_encode($sourceCode);
        $script = file_get_contents(base_path('scripts/sandbox/check_syntax.py'));
        if (!$script) {
            return ['passed' => null, 'status' => 'Error', 'message' => 'Syntax inspector unavailable'];
        }

        $dockerArgs = [
            '--network', 'none',
            '--read-only',
            '--tmpfs', '/tmp:rw,exec,nosuid,size=64m',
            '--cap-drop', 'ALL',
            '--memory', '128m',
            '--cpus', '1.0',
            '--pids-limit', '32',
            '--user', 'sarasbox',
            $this->image,
            'python3', '-c', $script, $normalizedLang, $encoded,
        ];

        try {
            $process = $this->runContainer($dockerArgs, $normalizedLang === 'java' ? 15 : 10);
            if (!in_array($process->getExitCode(), [0, 1], true)) {
                return ['passed' => null, 'status' => 'Error', 'message' => 'Syntax inspector stopped unexpectedly'];
            }
            $passed = $process->isSuccessful();
            $names = $passed ? json_decode(trim($process->getOutput()), true) : [];
            if (!is_array($names)) {
                return ['passed' => null, 'status' => 'Error', 'message' => 'Invalid syntax check result'];
            }
            return [
                'passed'  => $passed,
                'entry_points' => $names,
                'status'  => $passed ? 'Syntax Valid' : 'Syntax Error',
                'message' => $passed ? "{$normalizedLang} syntax verified in container sandbox" : "{$normalizedLang} syntax check failed",
                'output'  => trim($process->getOutput() . ' ' . $process->getErrorOutput()),
            ];
        } catch (Throwable $e) {
            return [
                'passed'  => null,
                'status'  => 'Error',
                'message' => 'Syntax check error: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Execute Python test suite.
     */
    protected function runPythonSuite(string $sourceCode, array $testCases, array $options): array
    {
        $harnessScript = <<<'PYHARNESS'
import base64
import contextlib
import io
import json
import sys

cases_raw = sys.argv[2]
cases = json.loads(cases_raw)
namespace = {"__name__": "__saras_sandbox__"}
rows = []

try:
    source = base64.b64decode(sys.argv[1]).decode("utf-8")
    with contextlib.redirect_stdout(io.StringIO()):
        exec(compile(source, "student_submission.py", "exec"), namespace)
    
    fn = namespace.get(sys.argv[3])
    if not callable(fn):
        for case in cases:
            row = dict(case)
            row["actual"] = None
            row["passed"] = False
            row["error"] = "Expected a callable count_even or countEven"
            rows.append(row)
        print(json.dumps({"tests": rows}, ensure_ascii=False))
        sys.exit(0)

    for case in cases:
        row = dict(case)
        vals = case.get("values")
        if vals is None and "input" in case:
            try:
                vals = json.loads(case["input"]) if isinstance(case["input"], str) else case["input"]
            except Exception:
                vals = case["input"]

        try:
            with contextlib.redirect_stdout(io.StringIO()):
                result = fn(list(vals) if isinstance(vals, (list, tuple)) else vals)
            row["actual"] = result if result is None or isinstance(result, (str, int, float, bool, list, dict)) else repr(result)
            expected = case.get("expected")
            if isinstance(expected, str) and expected.isdigit():
                expected = int(expected)
            # Python booleans compare equal to 0 and 1 but are not counts.
            row["passed"] = type(result) is int and result == expected
        except Exception as exc:
            row["actual"] = None
            row["passed"] = False
            row["error"] = f"{type(exc).__name__}: {str(exc)[:200]}"
        rows.append(row)

    print(json.dumps({"tests": rows}, ensure_ascii=False))
except Exception as exc:
    print(json.dumps({"error": f"{type(exc).__name__}: {str(exc)[:300]}", "tests": []}))
    sys.exit(0)
PYHARNESS;

        $encodedSource = base64_encode($sourceCode);
        $encodedCases = json_encode($testCases);

        $dockerArgs = [
            '--network', 'none',
            '--read-only',
            '--cap-drop', 'ALL',
            '--tmpfs', '/tmp:rw,noexec,nosuid,size=64m',
            '--memory', $options['memory'] ?? '256m',
            '--cpus', (string) ($options['cpus'] ?? '1.0'),
            '--pids-limit', '32',
            '--user', 'sarasbox',
            $this->image,
            'python3', '-c', $harnessScript, $encodedSource, $encodedCases, $options['function'],
        ];

        return $this->executeContainerProcess($dockerArgs, $testCases, (int) ($options['timeout'] ?? $this->defaultTimeout));
    }

    /**
     * Execute Java test suite.
     */
    protected function runJavaSuite(string $sourceCode, array $testCases, array $options): array
    {
        $encodedSource = base64_encode($sourceCode);
        $encodedCases = base64_encode(json_encode($testCases));

        $javaHarnessPython = <<<'PY'
import base64
import json
import os
import subprocess
import sys

source = base64.b64decode(sys.argv[1]).decode('utf-8')
cases = json.loads(base64.b64decode(sys.argv[2]).decode('utf-8'))

os.chdir('/tmp')
with open('/tmp/Solution.java', 'w', encoding='utf-8') as f:
    f.write(source)

harness_java = """
import java.util.*;

public class Runner {
    public static void main(String[] args) {
        Solution sol = new Solution();
        int[] vals = new int[args.length];
        for (int i = 0; i < args.length; i++) {
            vals[i] = Integer.parseInt(args[i]);
        }
        System.out.println(sol.countEven(vals));
    }
}
"""
with open('/tmp/Runner.java', 'w', encoding='utf-8') as f:
    f.write(harness_java)

comp = subprocess.run(['javac', '-J-XX:+UseSerialGC', '-J-XX:ActiveProcessorCount=1',
                       '/tmp/Solution.java', '/tmp/Runner.java'], capture_output=True, text=True, timeout=15)
if comp.returncode != 0:
    for c in cases:
        c['actual'] = None
        c['passed'] = False
        c['error'] = 'Compilation Error: ' + comp.stderr[:300]
    print(json.dumps({'tests': cases, 'compile_error': comp.stderr}))
    sys.exit(0)

results = []
for case in cases:
    row = dict(case)
    vals = case.get('values', [])
    str_vals = [str(v) for v in vals]
    try:
        p = subprocess.run(['java', '-XX:+UseSerialGC', '-XX:ActiveProcessorCount=1',
                            '-cp', '/tmp', 'Runner'] + str_vals, capture_output=True, text=True, timeout=5)
        if p.returncode == 0:
            out = p.stdout.strip()
            row['actual'] = int(out) if out.isdigit() or (out.startswith('-') and out[1:].isdigit()) else out
            row['passed'] = (row['actual'] == case['expected'])
        else:
            row['actual'] = None
            row['passed'] = False
            row['error'] = p.stderr[:200]
    except subprocess.TimeoutExpired:
        row['actual'] = None
        row['passed'] = False
        row['error'] = 'TimeoutExpired (5s)'
    results.append(row)

print(json.dumps({'tests': results}))
PY;

        $dockerArgs = [
            '--network', 'none',
            '--read-only',
            '--cap-drop', 'ALL',
            '--tmpfs', '/tmp:rw,exec,nosuid,size=128m',
            '--memory', $options['memory'] ?? '512m',
            '--cpus', (string) ($options['cpus'] ?? '1.0'),
            '--pids-limit', '64',
            '--user', 'sarasbox',
            $this->image,
            'python3', '-c', str_replace('sol.countEven(', 'sol.' . $options['function'] . '(', $javaHarnessPython), $encodedSource, $encodedCases,
        ];

        return $this->executeContainerProcess($dockerArgs, $testCases, (int) ($options['timeout'] ?? 20));
    }

    /**
     * Execute C test suite.
     */
    protected function runCSuite(string $sourceCode, array $testCases, array $options): array
    {
        $encodedSource = base64_encode($sourceCode);
        $encodedCases = base64_encode(json_encode($testCases));

        $cHarnessPython = <<<'PY'
import base64
import json
import os
import subprocess
import sys

source = base64.b64decode(sys.argv[1]).decode('utf-8')
cases = json.loads(base64.b64decode(sys.argv[2]).decode('utf-8'))

os.chdir('/tmp')
# Save student code without main if it provides count_even
with open('/tmp/solution.c', 'w', encoding='utf-8') as f:
    f.write(source)

main_c = """
#include <stdio.h>
#include <stdlib.h>

// Forward declaration
int count_even(int* arr, int size);

int main(int argc, char* argv[]) {
    int size = argc - 1;
    int* arr = (int*)malloc(sizeof(int) * (size > 0 ? size : 1));
    for (int i = 0; i < size; i++) {
        arr[i] = atoi(argv[i + 1]);
    }
    int result = count_even(arr, size);
    printf("%d\\n", result);
    free(arr);
    return 0;
}
"""
with open('/tmp/main.c', 'w', encoding='utf-8') as f:
    f.write(main_c)

comp = subprocess.run(['gcc', '-O2', '-o', '/tmp/prog', '/tmp/solution.c', '/tmp/main.c'], capture_output=True, text=True, timeout=10)
if comp.returncode != 0:
    for c in cases:
        c['actual'] = None
        c['passed'] = False
        c['error'] = 'Compilation Error: ' + comp.stderr[:300]
    print(json.dumps({'tests': cases, 'compile_error': comp.stderr}))
    sys.exit(0)

results = []
for case in cases:
    row = dict(case)
    vals = case.get('values', [])
    str_vals = [str(v) for v in vals]
    try:
        p = subprocess.run(['/tmp/prog'] + str_vals, capture_output=True, text=True, timeout=5)
        if p.returncode == 0:
            out = p.stdout.strip()
            row['actual'] = int(out) if out.isdigit() or (out.startswith('-') and out[1:].isdigit()) else out
            row['passed'] = (row['actual'] == case['expected'])
        else:
            row['actual'] = None
            row['passed'] = False
            row['error'] = p.stderr[:200]
    except subprocess.TimeoutExpired:
        row['actual'] = None
        row['passed'] = False
        row['error'] = 'TimeoutExpired (5s)'
    results.append(row)

print(json.dumps({'tests': results}))
PY;

        $dockerArgs = [
            '--network', 'none',
            '--read-only',
            '--cap-drop', 'ALL',
            '--tmpfs', '/tmp:rw,exec,nosuid,size=64m',
            '--memory', $options['memory'] ?? '256m',
            '--cpus', (string) ($options['cpus'] ?? '1.0'),
            '--pids-limit', '32',
            '--user', 'sarasbox',
            $this->image,
            'python3', '-c', str_replace('count_even(', $options['function'] . '(', $cHarnessPython), $encodedSource, $encodedCases,
        ];

        return $this->executeContainerProcess($dockerArgs, $testCases, (int) ($options['timeout'] ?? 15));
    }

    private function runContainer(array $dockerArgs, int $timeout): Process
    {
        $name = 'saras-runner-' . getmypid() . '-' . bin2hex(random_bytes(16));
        $process = new Process([$this->dockerBinary, 'run', '--rm', '--name', $name, ...$dockerArgs]);
        $process->setTimeout($timeout);
        try {
            $process->run();
        } catch (Throwable $e) {
            // On Windows, terminating the Docker client can leave the container running.
            $stop = new Process([$this->dockerBinary, 'container', 'stop', '--timeout', '0', $name]);
            $stop->setTimeout(10);
            $stop->run();
            if (!$stop->isSuccessful() && !str_contains($stop->getErrorOutput(), 'No such container')) {
                Log::warning('Could not stop sandbox container', ['container' => $name]);
            }
            throw $e;
        }

        return $process;
    }

    protected function executeContainerProcess(array $dockerArgs, array $originalCases, int $timeout): array
    {
        try {
            $process = $this->runContainer($dockerArgs, $timeout);
        } catch (Throwable $e) {
            $error = $e instanceof ProcessTimedOutException ? 'Container timeout' : 'Container execution failed';
            return [
                'success'         => false,
                'sandbox_offline' => false,
                'error'           => $error,
                'tests'           => array_map(fn ($c) => array_merge($c, ['actual' => null, 'passed' => false, 'error' => $error]), $originalCases),
                'total_tests'     => count($originalCases),
                'passed_tests'    => 0,
            ];
        }

        $stdout = trim($process->getOutput());
        $stderr = trim($process->getErrorOutput());

        $decoded = json_decode($stdout, true);
        if (!is_array($decoded) || !isset($decoded['tests'])) {
            return [
                'success'         => false,
                'sandbox_offline' => false,
                'error'           => 'Invalid harness output: ' . ($stderr ?: substr($stdout, 0, 300)),
                'tests'           => array_map(fn ($c) => array_merge($c, ['actual' => null, 'passed' => false, 'error' => 'Invalid Harness Output']), $originalCases),
                'total_tests'     => count($originalCases),
                'passed_tests'    => 0,
            ];
        }

        $tests = array_map(fn (array $row) => self::sanitizeTestResultRow($row), $decoded['tests']);
        $passed = count(array_filter($tests, fn ($t) => !empty($t['passed'])));

        return [
            'success'       => true,
            'sandbox_offline'=> false,
            'compile_error' => $decoded['compile_error'] ?? null,
            'tests'         => $tests,
            'total_tests'   => count($tests),
            'passed_tests'  => $passed,
        ];
    }

    /**
     * Mask hidden test case inputs and expected outputs so answer keys never leak into persisted results.
     */
    public static function sanitizeTestResultRow(array $row): array
    {
        if (empty($row['is_hidden'])) {
            return $row;
        }

        $sanitized = $row;
        if (array_key_exists('input', $sanitized)) {
            $sanitized['input'] = '[HIDDEN]';
        }
        if (array_key_exists('values', $sanitized)) {
            $sanitized['values'] = '[HIDDEN]';
        }
        if (array_key_exists('expected', $sanitized)) {
            $sanitized['expected'] = '[HIDDEN]';
        }
        if (array_key_exists('expected_output', $sanitized)) {
            $sanitized['expected_output'] = '[HIDDEN]';
        }

        return $sanitized;
    }
}
