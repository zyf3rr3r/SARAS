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

    public function test_local_syntax_check_passes_valid_python(): void
    {
        $result = (new Judge0Service())->localSyntaxCheck("x = 1\nprint(x)\n", 'python');

        if (!$result['available']) {
            $this->markTestSkipped('No local Python toolchain on this host');
        }
        $this->assertTrue($result['passed']);
    }

    public function test_local_syntax_check_catches_python_syntax_errors(): void
    {
        $result = (new Judge0Service())->localSyntaxCheck("def broken(:\n    pass\n", 'python');

        if (!$result['available']) {
            $this->markTestSkipped('No local Python toolchain on this host');
        }
        $this->assertFalse($result['passed']);
        $this->assertNotSame('', $result['message']);
        $this->assertStringContainsStringIgnoringCase('error', $result['message']);
    }

    public function test_unknown_language_is_reported_unverifiable(): void
    {
        $result = (new Judge0Service())->localSyntaxCheck("display 'hello'", 'cobol');

        $this->assertFalse($result['available']);
        $this->assertFalse($result['passed']);
    }

    public function test_validate_syntax_falls_back_to_local_check_when_offline(): void
    {
        $service = $this->offlineService();

        $valid = $service->validateSyntax("x = 1\nprint(x)\n", 'python');
        if (!$valid['local_check']['available']) {
            $this->markTestSkipped('No local Python toolchain on this host');
        }
        $this->assertTrue($valid['passed']);
        $this->assertSame('Local syntax check', $valid['status']);

        $broken = $service->validateSyntax("def broken(:\n    pass\n", 'python');
        $this->assertFalse($broken['passed']);
        $this->assertStringContainsStringIgnoringCase('error', $broken['message']);
    }

    public function test_offline_test_suite_passes_first_case_only_on_real_syntax(): void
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
        $this->assertSame(1, $result['passed_tests']);
        $this->assertSame(10.0, $result['earned_points']);
        $this->assertSame(30.0, $result['total_points']);
        $this->assertSame(33.3, $result['pass_rate']);

        $this->assertTrue($result['results'][0]['passed']);
        $this->assertSame('Syntax Check Passed (Sandbox Offline)', $result['results'][0]['status']);
        $this->assertFalse($result['results'][1]['passed']);
        $this->assertSame('Not Executed (Sandbox Offline)', $result['results'][1]['status']);
        $this->assertFalse($result['results'][2]['passed']);
    }

    public function test_offline_test_suite_fails_when_code_has_syntax_errors(): void
    {
        $service = $this->offlineService();
        $testCases = [
            ['id' => 1, 'input' => '', 'expected_output' => '1', 'points' => 10],
            ['id' => 2, 'input' => '2', 'expected_output' => '2', 'points' => 10],
        ];

        $result = $service->runTestCases("def broken(:\n    pass\n", 'python', $testCases);

        if (!$result['results'][0]['is_hidden'] && str_contains($result['results'][0]['actual_output'], 'toolchain')) {
            $this->markTestSkipped('No local Python toolchain on this host');
        }
        $this->assertTrue($result['sandbox_offline']);
        $this->assertSame(0, $result['passed_tests']);
        $this->assertSame(0.0, $result['earned_points']);
        $this->assertFalse($result['results'][0]['passed']);
        $this->assertSame('Syntax Check Failed (Sandbox Offline)', $result['results'][0]['status']);
    }
}
