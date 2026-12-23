<?php

namespace Tests\Unit;

use App\Services\DatabaseSandboxService;
use App\Services\Judge0Service;
use App\Services\OllamaService;
use App\Services\ProgrammingSandboxService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ProductionGradingIsolationTest extends TestCase
{
    public function test_synthetic_switches_cannot_authorize_non_test_execution(): void
    {
        Http::fake();
        config([
            'saras.allow_synthetic_ai_inference' => true,
            'saras.allow_live_synthetic_ai_http' => true,
            'saras.allow_synthetic_sandbox_execution' => true,
            'saras.allow_live_synthetic_sandbox_http' => true,
        ]);
        $original = app()->environment();
        try {
            foreach (['production', 'staging'] as $environment) {
                app()->instance('env', $environment);
                $model = new OllamaService();
                $this->assertFalse($model->isInferenceEnabled());
                $this->assertFalse($model->isLiveHttpEnabled());

                $judge = new Judge0Service();
                $this->assertFalse($judge->isExecutionEnabled());
                $this->assertFalse($judge->execute('print(1)', 'python')['success']);

                $sql = new DatabaseSandboxService(host: '127.0.0.1', port: 1);
                $this->assertFalse($sql->isAvailable());
                $this->assertTrue($sql->evaluateSubmission(1, 'SELECT 1')['sandbox_offline']);

                $runner = new ProgrammingSandboxService(dockerBinary: 'disabled-in-test');
                $this->assertTrue($runner->runTestSuite('python', 'print(1)', [])['sandbox_offline']);
                $this->assertNull($runner->validateSyntax('python', 'print(1)')['passed']);
            }
        } finally {
            app()->instance('env', $original);
        }
        Http::assertNothingSent();
    }
}
