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
            ['=+SUM($D$2:$D$6)', true],
            ['SUMPRODUCT(D2:D6)', true],
            ['SUMPRODUCT(D2:D5)', false],
            ['SUMPRODUCT(D2:D6,D2:D6)', false],
            ['SUMPRODUCT(D2:D6,)', false],
            ['', false],
            ['(D2+D3)+(D4+D5)+D6', true],
            ['=((D6+(D3+D4))+($D$2+D5))', true],
            ['(SUM(D2:D3)+D4)+SUM(D5,D6)', true],
            ['SUM(D2:D3,(D5+D4),D6)', true],
            ['(D2+D3)+(D4+D5)+D5', false],
            ['(D2+D3)+(D4+D5)+C6', false],
            ['D2+(D3+D4+D5+D6', false],
            ['D2+(D3+D4)+D5+D6)', false],
            ['(D2+D3)(D4+D5)+D6', false],
            ['(D2+D3)+(D4+D5)+D6+0', false],
            ['SUM(D2:D4+D5+D6)', false],
            ['SUM(D2:D3,,D4:D6)', false],
            ['SUMPRODUCT(D2,D3,D4,D5,D6)', false],
            ['10930', false],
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

    public static function products(): array
    {
        return [
            ['SUMPRODUCT(B2,C2)', true],
            ['=sumproduct( $C$2, B$2 )', true],
            ['SUMPRODUCT((B2)*(C2))', true],
            ['B2*C2*1', true],
            ['1.0*(C2*B2)', true],
            ['B2*(1*C2)', true],
            ['PRODUCT(B2:C2)', true],
            ['PRODUCT(C2:B2)', true],
            ['=+(C2*B2)', true],
            ['PRODUCT(D2:B2)', false],
            ['=+B2*C2+', false],
            ['SUM(B2*C2)', true],
            ['SUMPRODUCT(B2:C2)', false],
            ['SUMPRODUCT(B2:B3,C2:C3)', false],
            ['SUMPRODUCT(B2,C3)', false],
            ['SUMPRODUCT(B2,B2)', false],
            ['SUMPRODUCT(B2,C2,2)', false],
            ['SUMPRODUCT(B2,C2)+1', false],
            ['SUM(B2,C2)', false],
            ['B2*C3*1', false],
            ['B2*C2*10', false],
            ['B2*C2*1.01', false],
            ['B2*C2*1/1', false],
            ['B2*C2*D2', false],
            ['B 2*C2*1', false],
            ['B2*C2*1 0', false],
            ['=B2*C2*1+0', false],
            ['=SUMPRODUCT(B2,C2,)', false],
            ['=SUMPRODUCT(B2,C2)*SUMPRODUCT(B2,C2)', false],
            [str_repeat('SUM(', 50) . 'B2*C2' . str_repeat(')', 50), false],
            ['B2*C2*', false],
            ['B2*C2*1)', false],
            ['1*B2', false],
            ['1450', false],
        ];
    }

    #[DataProvider('products')]
    public function test_products_require_the_two_assigned_cells(string $formula, bool $expected): void
    {
        $service = app(EvaluationOrchestratorService::class);
        $matches = new ReflectionMethod($service, 'matchesSpreadsheetFormula');
        $this->assertSame($expected, $matches->invoke($service, $formula, ['B2*C2']));
    }

    public function test_product_ranges_cannot_include_extra_factors(): void
    {
        $service = app(EvaluationOrchestratorService::class);
        $matches = new ReflectionMethod($service, 'matchesSpreadsheetFormula');
        $this->assertFalse($matches->invoke($service, 'PRODUCT(B2:D2)', ['B2*D2']));
        $this->assertFalse($matches->invoke($service, 'PRODUCT(B2:C3)', ['B2*C3']));
        $this->assertTrue($matches->invoke($service, 'PRODUCT(Z2:AA2)', ['Z2*AA2']));
        $this->assertTrue($matches->invoke($service, 'PRODUCT(B2:B3)', ['B2*B3']));
    }

    public function test_default_programming_cases_detect_a_seven_item_cutoff_and_respect_custom_cases(): void
    {
        $runner = $this->createMock(ProgrammingSandboxService::class);
        $runner->method('isAvailable')->willReturn(true);
        $calls = [];
        $runner->expects($this->exactly(2))->method('runTestSuite')->willReturnCallback(
            static function ($language, $source, $cases) use (&$calls) {
                $calls[] = $cases;
                $passed = 0;
                foreach ($cases as $case) {
                    $values = array_slice($case['values'], 0, 7);
                    $count = count(array_filter($values, static fn (int $value) => $value % 2 === 0));
                    $passed += (int) ($count === $case['expected']);
                }
                return ['success' => true, 'total_tests' => count($cases), 'passed_tests' => $passed];
            }
        );
        $this->app->instance(ProgrammingSandboxService::class, $runner);
        $service = app(EvaluationOrchestratorService::class);
        $evaluate = new ReflectionMethod($service, 'evaluateProgrammingCriterionRule');
        $criterion = new RubricCriterion(['criterion_code' => 'PROG-03', 'criteria' => 'Functional tests']);
        $criterion->setRelation('testCases', collect());
        $submission = (new Submission())->setRelation('exam', null);
        $custom = [['name' => 'one value', 'values' => [0], 'expected' => 1]];
        $args = ['test_cases', 12.0, ['language' => 'python'], null, $submission];
        $default = $evaluate->invoke($service, $criterion, [], ...$args);
        $configured = $evaluate->invoke($service, $criterion, ['test_cases' => $custom], ...$args);
        $this->assertCount(6, $calls[0]);
        foreach ($calls[0] as $case) {
            $this->assertSame(count(array_filter($case['values'], static fn (int $n) => $n % 2 === 0)), $case['expected']);
        }
        $this->assertSame(8.0, $default['score']);
        $this->assertSame('PARTIAL', $default['evaluation_status']);
        $this->assertSame($custom, $calls[1]);
        $this->assertSame(12.0, $configured['score']);
    }

    public static function orders(): array
    {
        return [
            ['ORDER BY student_id', true],
            ['ORDER BY s.student_id ASC', true],
            ['ORDER BY (s.student_id) ASC', true],
            ['ORDER BY (student_id)', true],
            ['ORDER BY (student_id) DESC', false],
            ['ORDER BY (s.student_id + 1) ASC', false],
            ['ORDER BY (SELECT student_id)', false],
            ['ORDER BY (student_id', false],
            ['ORDER BY student_id)', false],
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
