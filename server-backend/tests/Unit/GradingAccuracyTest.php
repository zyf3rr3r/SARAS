<?php

namespace Tests\Unit;

use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Services\DatabaseSandboxService;
use App\Services\EvaluationOrchestratorService;
use App\Services\ProgrammingSandboxService;
use PHPUnit\Framework\Attributes\DataProvider;
use ReflectionMethod;
use Tests\TestCase;

class GradingAccuracyTest extends TestCase
{
    public function test_incomplete_sandbox_results_are_unresolved_instead_of_zero_or_full_credit(): void
    {
        $runner = $this->createMock(ProgrammingSandboxService::class);
        $runner->method('isAvailable')->willReturn(true);
        $runner->method('runTestSuite')->willReturnOnConsecutiveCalls(
            ['success' => false, 'total_tests' => 6, 'passed_tests' => 0, 'error' => 'Container timeout'],
            ['success' => true, 'total_tests' => 1, 'passed_tests' => 1]
        );
        $this->app->instance(ProgrammingSandboxService::class, $runner);
        $service = app(EvaluationOrchestratorService::class);
        $evaluate = new ReflectionMethod($service, 'evaluateProgrammingCriterionRule');
        $criterion = new RubricCriterion(['criterion_code' => 'PROG-03', 'criteria' => 'Functional tests']);
        $criterion->setRelation('testCases', collect());
        $submission = (new Submission())->setRelation('exam', null);
        foreach (['timeout', 'missing rows'] as $reason) {
            $check = $evaluate->invoke($service, $criterion, [], 'test_cases', 12.0, ['language' => 'java'], null, $submission);
            $this->assertSame('ERROR', $check['evaluation_status'], $reason);
            $this->assertNull($check['score'], $reason);
        }
    }

    public function test_numbered_headings_require_a_complete_section_label(): void
    {
        $service = app(EvaluationOrchestratorService::class);
        $evaluate = new ReflectionMethod($service, 'evaluateWordCriterionRule');
        $criterion = new RubricCriterion(['criteria' => 'Objectives heading']);
        $rule = ['heading' => 'Objectives', 'require_heading_style' => true];
        foreach (['1. Objectives' => true, '2.3) OBJECTIVES' => true, 'Objectives' => true,
                  '1. Objectives and results' => false, 'Objectives mentioned in prose' => false,
                  '3. Nonobjectives' => false] as $text => $expected) {
            $answer = $evaluate->invoke($service, $criterion, $rule, 'required_heading', 4.0, [
                'parsed' => true, 'headings' => [['text' => $text]], 'paragraphs' => [['text' => 'Objectives']],
            ]);
            $this->assertSame($expected ? 4.0 : 0.0, $answer['score'], $text);
        }
    }

    public static function sums(): array
    {
        return [
            ['SUM(D2:D3,D4:D6)', true],
            ['D6+D5+D4+D3+D2', true],
            ['SUM($D$4:$D$6)+SUM(D2:D3)', true],
            ['SUM(D2:D4,D4:D6)', false],
            ['SUM(D2:D3,D5:D6)', false],
            ['D6+D5+D4+D3+D3', false],
            ['SUM(C2:C6)', false],
            ['SUM(D2:D6,1)', false],
            ['SUM(D2:D9999999)', false],
            ['SUM(D2:D6)-D3', false],
            ['D2:D6', false],
        ];
    }

    #[DataProvider('sums')]
    public function test_total_requires_each_line_exactly_once(string $formula, bool $expected): void
    {
        $service = app(EvaluationOrchestratorService::class);
        $matches = new ReflectionMethod($service, 'matchesSpreadsheetFormula');
        $this->assertSame($expected, $matches->invoke($service, $formula, ['SUM(D2:D6)']));
    }

    public function test_grouping_factors_does_not_relax_cell_references(): void
    {
        $service = app(EvaluationOrchestratorService::class);
        $matches = new ReflectionMethod($service, 'matchesSpreadsheetFormula');
        foreach (['(B2)*(C2)' => true, '($C2)*($B2)' => true, '(B2)*(C3)' => false,
                  '(B2)+(C2)' => false, 'B2*C2*2' => false, 'B2*C2+1' => false] as $formula => $expected) {
            $this->assertSame($expected, $matches->invoke($service, $formula, ['B2*C2']), $formula);
        }
    }

    public static function orders(): array
    {
        return [
            ['ORDER BY student_id', true],
            ['ORDER BY s.student_id ASC', true],
            ['ORDER BY `s`.`student_id`', true],
            ['ORDER BY 1', true],
            ['ORDER BY 1 ASC LIMIT 2', true],
            ['ORDER BY 2 ASC', false],
            ['ORDER BY student_id DESC', false],
            ['ORDER BY 1 + 0', false],
            ['ORDER BY full_name, student_id ASC', false],
            ['/* ORDER BY student_id ASC */', false],
            ['-- ORDER BY student_id ASC', false],
            ["WHERE full_name = 'ORDER BY student_id ASC'", false],
            ['WHERE student_id IN (SELECT student_id FROM students ORDER BY student_id ASC)', false],
        ];
    }

    #[DataProvider('orders')]
    public function test_only_the_outer_ordering_clause_counts(string $tail, bool $expected): void
    {
        $sandbox = app(DatabaseSandboxService::class);
        $matches = new ReflectionMethod($sandbox, 'matchesOrder');
        $query = "SELECT s.student_id, s.full_name FROM students s $tail";
        $this->assertSame($expected, $matches->invoke($sandbox, $query, ['student_id', 'full_name'], 'student_id ASC'));
    }
}
