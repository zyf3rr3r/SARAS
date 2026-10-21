<?php

require __DIR__ . '/../../vendor/autoload.php';
$app = require_once __DIR__ . '/../../bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$svc = app('App\Services\ProgrammingSandboxService');
echo "ProgrammingSandboxService available: " . ($svc->isAvailable() ? "YES" : "NO") . PHP_EOL;

$cases = [
    ["name" => "positive even integers", "values" => [2, 4, 6, 8], "expected" => 4],
    ["name" => "no even integers", "values" => [1, 3, 5], "expected" => 0],
    ["name" => "empty list", "values" => [], "expected" => 0],
    ["name" => "zero and mixed negatives", "values" => [0, 1, -2, -3], "expected" => 2],
    ["name" => "negative even integers", "values" => [-4, -6, 7, 9], "expected" => 2],
    ["name" => "repeated even integers", "values" => [2, 2, 3, 4], "expected" => 3],
];

// 1. Python Correct
$pyCorrect = file_get_contents('C:/Users/gabri/Downloads/SARAS_Programming_Test01/SARAS_Programming_01_Correct.py');
$resPyCorrect = $svc->runTestSuite('python', $pyCorrect, $cases);
echo "\nPython Correct: passed {$resPyCorrect['passed_tests']}/{$resPyCorrect['total_tests']} tests\n";

// 2. Python Buggy
$pyBuggy = file_get_contents('C:/Users/gabri/Downloads/SARAS_Programming_Test01/SARAS_Programming_01_Buggy.py');
$resPyBuggy = $svc->runTestSuite('python', $pyBuggy, $cases);
echo "Python Buggy: passed {$resPyBuggy['passed_tests']}/{$resPyBuggy['total_tests']} tests (expected 4/6 passed)\n";

// 3. Java Correct
$javaCorrect = <<<'JAVA'
public class Solution {
    public int countEven(int[] numbers) {
        int count = 0;
        for (int n : numbers) {
            if (n % 2 == 0) {
                count++;
            }
        }
        return count;
    }
}
JAVA;
$resJavaCorrect = $svc->runTestSuite('java', $javaCorrect, $cases);
echo "Java Correct: passed {$resJavaCorrect['passed_tests']}/{$resJavaCorrect['total_tests']} tests\n";

// 4. Java Buggy
$javaBuggy = <<<'JAVA'
public class Solution {
    public int countEven(int[] numbers) {
        int count = 0;
        for (int n : numbers) {
            if (n > 0 && n % 2 == 0) {
                count++;
            }
        }
        return count;
    }
}
JAVA;
$resJavaBuggy = $svc->runTestSuite('java', $javaBuggy, $cases);
echo "Java Buggy: passed {$resJavaBuggy['passed_tests']}/{$resJavaBuggy['total_tests']} tests (expected 4/6 passed)\n";

// 5. C Correct
$cCorrect = <<<'C'
int count_even(int* numbers, int size) {
    int count = 0;
    for (int i = 0; i < size; i++) {
        if (numbers[i] % 2 == 0) {
            count++;
        }
    }
    return count;
}
C;
$resCCorrect = $svc->runTestSuite('c', $cCorrect, $cases);
echo "C Correct: passed {$resCCorrect['passed_tests']}/{$resCCorrect['total_tests']} tests\n";

// 6. C Buggy
$cBuggy = <<<'C'
int count_even(int* numbers, int size) {
    int count = 0;
    for (int i = 0; i < size; i++) {
        if (numbers[i] > 0 && numbers[i] % 2 == 0) {
            count++;
        }
    }
    return count;
}
C;
$resCBuggy = $svc->runTestSuite('c', $cBuggy, $cases);
echo "C Buggy: passed {$resCBuggy['passed_tests']}/{$resCBuggy['total_tests']} tests (expected 4/6 passed)\n";
