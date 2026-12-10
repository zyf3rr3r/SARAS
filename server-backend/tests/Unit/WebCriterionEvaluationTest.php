<?php

namespace Tests\Unit;

use App\Models\RubricCriterion;
use App\Services\EvaluationOrchestratorService;
use App\Services\WebProjectRuntimeService;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use ReflectionClass;
use Tests\TestCase;

class WebCriterionEvaluationTest extends TestCase
{
    public function test_web_checks_use_recorded_project_evidence(): void
    {
        $service = (new ReflectionClass(EvaluationOrchestratorService::class))->newInstanceWithoutConstructor();
        $method = new \ReflectionMethod(EvaluationOrchestratorService::class, 'evaluateWebCriterionRule');
        $criterion = new RubricCriterion(['criteria' => 'Client interactivity']);

        $missing = $method->invoke($service, $criterion, 'client_interactivity', 15.0, [
            'manifest' => ['js' => ['app.js']],
            'js' => ['has_events' => false],
        ]);
        $this->assertSame('NOT_MET', $missing['evaluation_status']);
        $this->assertSame(0.0, $missing['score']);

        $found = $method->invoke($service, $criterion, 'client_interactivity', 15.0, [
            'manifest' => ['js' => ['app.js']],
            'js' => ['has_events' => true],
        ]);
        $this->assertSame('MET', $found['evaluation_status']);
        $this->assertSame(15.0, $found['score']);

        $markup = $method->invoke($service, $criterion, 'frontend_structure', 20.0, [
            'manifest' => ['html' => ['index.html']],
            'html' => ['has_form' => true, 'has_semantic' => false],
        ]);
        $this->assertSame('NOT_MET', $markup['evaluation_status']);
        $this->assertNull($method->invoke($service, $criterion, 'unconfigured_check', 15.0, []));

        $backend = $method->invoke($service, $criterion, 'backend_processing', 25.0, [
            'manifest' => ['php' => ['save.php']],
            'php' => ['syntax_valid' => true, 'handles_request' => true],
        ]);
        $this->assertSame('NEEDS_REVIEW', $backend['evaluation_status']);
        $this->assertNull($backend['score']);
    }

    public function test_php_request_tests_score_observed_runner_results(): void
    {
        $path = base_path('tests/Fixtures/Evaluation/runtime-test-' . bin2hex(random_bytes(5)) . '.php');
        file_put_contents($path, '<?php echo "saved";');
        try {
            Config::set('saras.allow_synthetic_sandbox_execution', true);
            Config::set('services.web_runner.url', 'http://web-runner.test');
            Config::set('services.web_runner.token', 'test-token');
            Http::fake(['web-runner.test/*' => Http::response([
                'success' => true,
                'tests' => [
                    ['name' => 'Save', 'passed' => true],
                    ['name' => 'Reject empty', 'passed' => false],
                ],
            ])]);
            $service = (new ReflectionClass(EvaluationOrchestratorService::class))->newInstanceWithoutConstructor();
            $method = new \ReflectionMethod(EvaluationOrchestratorService::class, 'evaluateWebCriterionRule');
            $criterion = new RubricCriterion(['criteria' => 'Backend behavior']);
            $tests = [
                ['entry_file' => basename($path), 'expected_output_contains' => 'saved'],
                ['entry_file' => basename($path), 'expected_output_contains' => 'error'],
            ];
            $outcome = $method->invoke($service, $criterion, 'backend_processing', 25.0, [
                'manifest' => ['php' => [basename($path)]],
                'php' => ['syntax_valid' => true, 'handles_request' => true],
            ], ['runtime_tests' => $tests], [$path]);
            $this->assertSame('PARTIAL', $outcome['evaluation_status']);
            $this->assertSame(12.5, $outcome['score']);
            $this->assertSame('1/2 isolated PHP request tests passed.', $outcome['details']['message']);
        } finally {
            @unlink($path);
        }
    }

    public function test_runtime_tests_fail_closed_without_an_isolated_runner(): void
    {
        Config::set('saras.allow_synthetic_sandbox_execution', true);
        Config::set('services.web_runner.url', null);
        Config::set('services.web_runner.token', null);
        $result = app(WebProjectRuntimeService::class)->run([], [[
            'entry_file' => 'save.php',
            'expected_output_contains' => 'Saved',
        ]]);
        $this->assertFalse($result['available']);
        $this->assertSame('Isolated Web Development runner is not configured.', $result['error']);
    }

    public function test_configured_php_request_check_stays_unresolved_when_runner_is_offline(): void
    {
        Config::set('saras.allow_synthetic_sandbox_execution', true);
        Config::set('services.web_runner.url', null);
        Config::set('services.web_runner.token', null);
        $service = (new ReflectionClass(EvaluationOrchestratorService::class))->newInstanceWithoutConstructor();
        $method = new \ReflectionMethod(EvaluationOrchestratorService::class, 'evaluateWebCriterionRule');
        $criterion = new RubricCriterion(['criteria' => 'Backend behavior']);
        $outcome = $method->invoke($service, $criterion, 'backend_processing', 25.0, [
            'manifest' => ['php' => ['save.php']],
            'php' => ['syntax_valid' => true, 'handles_request' => true],
        ], ['runtime_tests' => [['entry_file' => 'save.php', 'expected_output_contains' => 'Saved']]], []);
        $this->assertSame('ERROR', $outcome['evaluation_status']);
        $this->assertNull($outcome['score']);
    }

    public function test_database_request_contract_requires_a_read_only_expectation(): void
    {
        $valid = [[
            'entry_file' => 'save.php',
            'method' => 'POST',
            'post' => ['title' => 'Assessment'],
            'schema_file' => 'schema.sql',
            'expected_sql_scalar' => ['query' => 'SELECT COUNT(*) FROM tasks', 'value' => '1'],
        ]];
        $this->assertNull(WebProjectRuntimeService::validateTests($valid));
        $valid[0]['expected_sql_scalar']['query'] = 'DELETE FROM tasks';
        $this->assertNotNull(WebProjectRuntimeService::validateTests($valid));
    }
}
