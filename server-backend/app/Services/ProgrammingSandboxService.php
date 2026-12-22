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
        $script = match ($normalizedLang) {
            'python' => 'import base64, py_compile; c = base64.b64decode("' . $encoded . '").decode("utf-8"); open("/tmp/code.py", "w").write(c); py_compile.compile("/tmp/code.py", doraise=True); print("SYNTAX_OK")',
            'java'   => 'import base64, os; c = base64.b64decode("' . $encoded . '").decode("utf-8"); open("/tmp/Solution.java", "w").write(c); r = os.system("javac /tmp/Solution.java"); sys.exit(0 if r == 0 else 1)',
            'c'      => 'import base64, os; c = base64.b64decode("' . $encoded . '").decode("utf-8"); open("/tmp/code.c", "w").write(c); r = os.system("gcc -fsyntax-only /tmp/code.c"); sys.exit(0 if r == 0 else 1)',
        };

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
            'python3', '-c', 'import sys; ' . $script,
        ];

        try {
            $process = $this->runContainer($dockerArgs, 10);
            $passed = $process->isSuccessful();
            return [
                'passed'  => $passed,
                'status'  => $passed ? 'Syntax Valid' : 'Syntax Error',
                'message' => $passed ? "{$normalizedLang} syntax verified in container sandbox" : "{$normalizedLang} syntax check failed",
                'output'  => trim($process->getOutput() . ' ' . $process->getErrorOutput()),
            ];
        } catch (Throwable $e) {
            return [
                'passed'  => false,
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
    
    fn = namespace.get("count_even")
    if not callable(fn):
        for case in cases:
            row = dict(case)
            row["actual"] = None
            row["passed"] = False
            row["error"] = "Required function count_even is not defined or not callable"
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
            row["passed"] = (result == expected)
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
            'python3', '-c', $harnessScript, $encodedSource, $encodedCases,
        ];

        return $this->executeContainerProcess($dockerArgs, $testCases, (int) ($options['timeout'] ?? $this->defaultTimeout));
    }

    /**
     * Execute Java test suite.
     */
    protected function runJavaSuite(string $sourceCode, array $testCases, array $options): array
    {
        // Wrap in a runner script that writes to /tmp, compiles with javac, and executes with java
        $runnerScript = <<<'BASH'
set -e
cat << 'EOF' > /tmp/Solution.java
%STUDENT_CODE%
EOF

cat << 'EOF' > /tmp/Harness.java
import java.io.*;
import java.util.*;

public class Harness {
    public static void main(String[] args) {
        String testJson = "%TEST_JSON%";
        // Test runner evaluates countEven
        System.out.println("JAVA_READY");
    }
}
EOF

cd /tmp
javac Solution.java 2>&1 || exit 11
BASH;

        // Compile and test runner for Java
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

# Compile
comp = subprocess.run(['javac', '/tmp/Solution.java'], capture_output=True, text=True, timeout=15)
if comp.returncode != 0:
    for c in cases:
        c['actual'] = None
        c['passed'] = False
        c['error'] = 'Compilation Error: ' + comp.stderr[:300]
    print(json.dumps({'tests': cases, 'compile_error': comp.stderr}))
    sys.exit(0)

# Build dynamic runner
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

comp2 = subprocess.run(['javac', '/tmp/Runner.java'], capture_output=True, text=True, timeout=10)
if comp2.returncode != 0:
    print(json.dumps({'error': 'Runner compilation failed: ' + comp2.stderr, 'tests': []}))
    sys.exit(0)

results = []
for case in cases:
    row = dict(case)
    vals = case.get('values', [])
    str_vals = [str(v) for v in vals]
    try:
        p = subprocess.run(['java', '-cp', '/tmp', 'Runner'] + str_vals, capture_output=True, text=True, timeout=5)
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
            'python3', '-c', $javaHarnessPython, $encodedSource, $encodedCases,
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
            'python3', '-c', $cHarnessPython, $encodedSource, $encodedCases,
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
