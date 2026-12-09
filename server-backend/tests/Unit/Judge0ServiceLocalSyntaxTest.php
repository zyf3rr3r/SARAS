<?php

namespace Tests\Unit;

use App\Services\Judge0Service;
use Tests\TestCase;

class Judge0ServiceLocalSyntaxTest extends TestCase
{
    private function offlineService(): Judge0Service
    {
        $mock = $this->getMockBuilder(Judge0Service::class)
            ->onlyMethods(['execute'])
            ->getMock();
        $mock->method('execute')->willReturn([
            'success' => false,
            'error'   => 'Judge0 unavailable: connection refused',
        ]);

        return $mock;
    }

    public function test_host_local_syntax_check_is_disabled_for_valid_python(): void
    {
        $result = (new Judge0Service())->localSyntaxCheck("x = 1\nprint(x)\n", 'python');

        $this->assertFalse($result['available']);
        $this->assertNull($result['passed']);
        $this->assertTrue($result['sandbox_offline']);
        $this->assertSame('Host execution disabled', $result['status']);
    }

    public function test_host_local_syntax_check_is_disabled_for_invalid_python(): void
    {
        $result = (new Judge0Service())->localSyntaxCheck("def broken(:\n    pass\n", 'python');

        $this->assertFalse($result['available']);
        $this->assertNull($result['passed']);
        $this->assertTrue($result['sandbox_offline']);
    }

    public function test_unknown_language_is_reported_unverifiable(): void
    {
        $result = (new Judge0Service())->localSyntaxCheck("display 'hello'", 'cobol');

        $this->assertFalse($result['available']);
        $this->assertNull($result['passed']);
        $this->assertTrue($result['sandbox_offline']);
    }

    public function test_validate_syntax_fails_closed_when_sandbox_offline_without_host_execution(): void
    {
        $service = $this->offlineService();

        $valid = $service->validateSyntax("x = 1\nprint(x)\n", 'python');
        $this->assertNull($valid['passed']);
        $this->assertTrue($valid['sandbox_offline']);
        $this->assertSame('ERROR', $valid['status']);

        $broken = $service->validateSyntax("def broken(:\n    pass\n", 'python');
        $this->assertNull($broken['passed']);
        $this->assertTrue($broken['sandbox_offline']);
        $this->assertSame('ERROR', $broken['status']);
    }

    public function test_offline_test_suite_never_marks_runtime_cases_as_passed(): void
    {
        $service = $this->offlineService();
        $testCases = [
            ['id' => 1, 'input' => '', 'expected_output' => '1', 'points' => 10],
            ['id' => 2, 'input' => '2', 'expected_output' => '2', 'points' => 10],
            ['id' => 3, 'input' => '3', 'expected_output' => '3', 'points' => 10],
        ];

        $result = $service->runTestCases("x = 1\nprint(x)\n", 'python', $testCases);

        $this->assertTrue($result['sandbox_offline']);
        $this->assertSame(3, $result['total_tests']);
        $this->assertSame(0, $result['passed_tests']);
        $this->assertSame(0.0, $result['earned_points']);
        $this->assertSame(30.0, $result['total_points']);
        $this->assertSame(0.0, $result['pass_rate']);

        foreach ($result['results'] as $row) {
            $this->assertFalse($row['passed']);
            $this->assertSame(0.0, $row['earned_points']);
            $this->assertSame('Not Executed (Sandbox Offline)', $row['status']);
        }
    }

    public function test_offline_test_suite_reports_unexecuted_when_code_has_syntax_errors(): void
    {
        $service = $this->offlineService();
        $testCases = [
            ['id' => 1, 'input' => '', 'expected_output' => '1', 'points' => 10],
            ['id' => 2, 'input' => '2', 'expected_output' => '2', 'points' => 10],
        ];

        $result = $service->runTestCases("def broken(:\n    pass\n", 'python', $testCases);

        $this->assertTrue($result['sandbox_offline']);
        $this->assertSame(0, $result['passed_tests']);
        $this->assertSame(0.0, $result['earned_points']);
        $this->assertFalse($result['results'][0]['passed']);
        $this->assertSame('Not Executed (Sandbox Offline)', $result['results'][0]['status']);
    }
}
