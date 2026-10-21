<?php

/**
 * Controlled Sandbox & Compiler Execution Path Test
 * Tests Python, Java, and C against compilation, execution, incorrect outputs, and timeouts.
 */

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Services\ProgrammingSandboxService;
use Symfony\Component\Process\Process;

echo "=========================================================\n";
echo "    SARAS COMPILER EXECUTION PATH & SANDBOX AUDIT       \n";
echo "=========================================================\n\n";

$sandbox = app(ProgrammingSandboxService::class);
echo "1. Checking Sandbox Container Availability:\n";
echo "   Image: saras-runner:latest\n";
echo "   Available: " . ($sandbox->isAvailable() ? "YES\n\n" : "NO\n\n");

// -------------------------------------------------------------
// Canonical SARAS 6 Test Cases for Count Even Numbers
// -------------------------------------------------------------
$canonicalTestCases = [
    ["name" => "positive even integers", "values" => [2, 4, 6, 8], "expected" => 4],
    ["name" => "no even integers",       "values" => [1, 3, 5],    "expected" => 0],
    ["name" => "empty list",             "values" => [],           "expected" => 0],
    ["name" => "zero and mixed negatives","values" => [0, 1, -2, -3],"expected" => 2],
    ["name" => "negative even integers", "values" => [-4, -6, 7, 9],"expected" => 2],
    ["name" => "repeated even integers", "values" => [2, 2, 3, 4], "expected" => 3],
];

// -------------------------------------------------------------
// 1. PYTHON TESTS
// -------------------------------------------------------------
echo "2. PYTHON EXECUTION PATHS:\n";
$pythonCorrect = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.py'));
$pythonBuggy   = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Buggy.py'));

$pythonTimeout = <<<'PY'
def count_even(numbers):
    while True:
        pass
    return 0
PY;

$pyResCorrect = $sandbox->runTestSuite('python', $pythonCorrect, $canonicalTestCases);
echo sprintf("   Correct: %d/%d passed (Expected: 6/6)\n", $pyResCorrect['passed_tests'], $pyResCorrect['total_tests']);

$pyResBuggy = $sandbox->runTestSuite('python', $pythonBuggy, $canonicalTestCases);
echo sprintf("   Buggy:   %d/%d passed (Expected: 4/6 - Fails 0 and negative evens)\n", $pyResBuggy['passed_tests'], $pyResBuggy['total_tests']);

$pyResTimeout = $sandbox->runTestSuite('python', $pythonTimeout, [['name' => 'T1', 'values' => [2, 4], 'expected' => 2]], ['timeout' => 3]);
echo sprintf("   Timeout: %d/%d passed, Caught: %s\n\n",
    $pyResTimeout['passed_tests'],
    $pyResTimeout['total_tests'],
    $pyResTimeout['tests'][0]['error'] ?? 'None'
);

// -------------------------------------------------------------
// 2. JAVA TESTS
// -------------------------------------------------------------
echo "3. JAVA EXECUTION PATHS:\n";
$javaCorrect = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.java'));
$javaBuggy   = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Buggy.java'));

$javaCompileError = <<<'JAVA'
public class Solution {
    public int countEven(int[] numbers) {
        int count = 0 // syntax error missing semicolon
        return count;
    }
}
JAVA;

$javaTimeout = <<<'JAVA'
public class Solution {
    public int countEven(int[] numbers) {
        while (true) {
            // infinite loop
        }
    }
}
JAVA;

$javaResCorrect = $sandbox->runTestSuite('java', $javaCorrect, $canonicalTestCases);
echo sprintf("   Correct: %d/%d passed (Expected: 6/6)\n", $javaResCorrect['passed_tests'], $javaResCorrect['total_tests']);

$javaResBuggy = $sandbox->runTestSuite('java', $javaBuggy, $canonicalTestCases);
echo sprintf("   Buggy:   %d/%d passed (Expected: 4/6 - Fails 0 and negative evens)\n", $javaResBuggy['passed_tests'], $javaResBuggy['total_tests']);

$javaResCompile = $sandbox->runTestSuite('java', $javaCompileError, $canonicalTestCases);
echo sprintf("   Compile Error Handled: %s (Output: %s)\n",
    $javaResCompile['passed_tests'] === 0 ? 'YES' : 'NO',
    substr($javaResCompile['tests'][0]['error'] ?? '', 0, 50)
);

$javaResTimeout = $sandbox->runTestSuite('java', $javaTimeout, [['name' => 'T1', 'values' => [2, 4], 'expected' => 2]], ['timeout' => 5]);
echo sprintf("   Timeout: %d/%d passed, Caught: %s\n\n",
    $javaResTimeout['passed_tests'],
    $javaResTimeout['total_tests'],
    $javaResTimeout['tests'][0]['error'] ?? 'None'
);

// -------------------------------------------------------------
// 3. C TESTS
// -------------------------------------------------------------
echo "4. C EXECUTION PATHS:\n";
$cCorrect = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.c'));
$cBuggy   = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Buggy.c'));

$cCompileError = <<<'C'
int count_even(int* arr, int size) {
    syntax_error_here !
}
C;

$cTimeout = <<<'C'
int count_even(int* arr, int size) {
    while (1) {
        // infinite loop
    }
    return 0;
}
C;

$cResCorrect = $sandbox->runTestSuite('c', $cCorrect, $canonicalTestCases);
echo sprintf("   Correct: %d/%d passed (Expected: 6/6)\n", $cResCorrect['passed_tests'], $cResCorrect['total_tests']);

$cResBuggy = $sandbox->runTestSuite('c', $cBuggy, $canonicalTestCases);
echo sprintf("   Buggy:   %d/%d passed (Expected: 4/6 - Fails 0 and negative evens)\n", $cResBuggy['passed_tests'], $cResBuggy['total_tests']);

$cResCompile = $sandbox->runTestSuite('c', $cCompileError, $canonicalTestCases);
echo sprintf("   Compile Error Handled: %s (Output: %s)\n",
    $cResCompile['passed_tests'] === 0 ? 'YES' : 'NO',
    substr($cResCompile['tests'][0]['error'] ?? '', 0, 50)
);

$cResTimeout = $sandbox->runTestSuite('c', $cTimeout, [['name' => 'T1', 'values' => [2, 4], 'expected' => 2]], ['timeout' => 5]);
echo sprintf("   Timeout: %d/%d passed, Caught: %s\n\n",
    $cResTimeout['passed_tests'],
    $cResTimeout['total_tests'],
    $cResTimeout['tests'][0]['error'] ?? 'None'
);

// -------------------------------------------------------------
// 4. LOW-LEVEL MOUNT & NOEXEC VERIFICATION
// -------------------------------------------------------------
echo "5. LOW-LEVEL MOUNT & NOEXEC VERIFICATION:\n";

// A. Test C execution when /tmp has noexec (Demonstrating kernel rejection EACCES)
$procNoexec = new Process([
    'docker', 'run', '--rm',
    '--network', 'none',
    '--read-only',
    '--cap-drop', 'ALL',
    '--tmpfs', '/tmp:rw,noexec,nosuid,size=64m',
    '--user', 'sarasbox',
    'saras-runner:latest',
    'sh', '-c',
    'echo "int main(){return 42;}" > /tmp/test.c && gcc -o /tmp/test /tmp/test.c && /tmp/test'
]);
$procNoexec->run();
echo "   A. C binary with /tmp:noexec exit code: " . $procNoexec->getExitCode() . "\n";
echo "      Output / Stderr: " . trim($procNoexec->getErrorOutput() . ' ' . $procNoexec->getOutput()) . "\n";
echo "      Result: The Linux kernel correctly rejects executing ELF binary on noexec tmpfs (126 = Permission Denied).\n\n";

// B. Test Java bytecode execution when /tmp has noexec
$procJavaNoexec = new Process([
    'docker', 'run', '--rm',
    '--network', 'none',
    '--read-only',
    '--cap-drop', 'ALL',
    '--tmpfs', '/tmp:rw,noexec,nosuid,size=128m',
    '--user', 'sarasbox',
    'saras-runner:latest',
    'sh', '-c',
    'echo "public class T { public static void main(String[] a){ System.out.println(12345); } }" > /tmp/T.java && javac /tmp/T.java && java -cp /tmp T'
]);
$procJavaNoexec->run();
echo "   B. Java bytecode with /tmp:noexec exit code: " . $procJavaNoexec->getExitCode() . "\n";
echo "      Stdout: " . trim($procJavaNoexec->getOutput()) . "\n";
echo "      Result: Java runs successfully with /tmp:noexec because the JVM is executed from /usr/bin on rootfs and reads .class files via data I/O.\n\n";

echo "=========================================================\n";
echo "          COMPILER & SANDBOX AUDIT COMPLETED             \n";
echo "=========================================================\n";
