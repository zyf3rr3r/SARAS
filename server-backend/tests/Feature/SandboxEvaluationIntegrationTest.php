<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Services\DatabaseSandboxService;
use App\Services\EvaluationOrchestratorService;
use App\Services\ProgrammingSandboxService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

class SandboxEvaluationIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected EvaluationOrchestratorService $orchestrator;
    protected User $student;
    protected Exam $exam;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_synthetic_sandbox_execution' => true]);

        $this->orchestrator = app(EvaluationOrchestratorService::class);

        $this->student = User::factory()->create(['role' => 'student']);
        $this->exam = Exam::create([
            'name'        => 'Competency Sandbox Evaluation Exam',
            'code'        => 'SANDBOX-01',
            'year_level'  => 3,
            'status'      => 'active',
            'created_by'  => $this->student->id,
        ]);
    }

    public function test_sql_reference_correct_scores_20_out_of_20(): void
    {
        $dbSandbox = app(DatabaseSandboxService::class);
        if (!$dbSandbox->isAvailable()) {
            $this->markTestSkipped('MySQL evaluation container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'SQL Database Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        $c1 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'database',
            'criteria'       => 'Required students table',
            'criterion_code' => 'DB-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'db_table'],
        ]);
        $c2 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'database',
            'criteria'       => 'Required columns and data types',
            'criterion_code' => 'DB-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'db_schema'],
        ]);
        $c3 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'database',
            'criteria'       => 'Four required records',
            'criterion_code' => 'DB-03',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'db_records'],
        ]);
        $c4 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'database',
            'criteria'       => 'SELECT column projection',
            'criterion_code' => 'DB-04',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 4,
            'rule_config'    => ['check' => 'db_projection'],
        ]);
        $c5 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'database',
            'criteria'       => 'Correct filtering and ascending sorting',
            'criterion_code' => 'DB-05',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 5,
            'rule_config'    => ['check' => 'db_query'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'database',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $sqlPath = base_path('tests/Fixtures/Evaluation/SARAS_SQL_Test01_Correct.sql');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'sql',
            'original_name' => 'SARAS_SQL_Test01_Correct.sql',
            'file_path'     => $sqlPath,
            'file_size'     => filesize($sqlPath),
            'mime_type'     => 'text/plain',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(5, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        $this->assertEquals(20.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(100.0, $totals['percentage_score']);
    }

    public function test_sql_reference_buggy_scores_12_out_of_20(): void
    {
        $dbSandbox = app(DatabaseSandboxService::class);
        if (!$dbSandbox->isAvailable()) {
            $this->markTestSkipped('MySQL evaluation container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'SQL Database Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        foreach ([
            ['DB-01', 'Required students table', 'db_table'],
            ['DB-02', 'Required columns and data types', 'db_schema'],
            ['DB-03', 'Four required records', 'db_records'],
            ['DB-04', 'SELECT column projection', 'db_projection'],
            ['DB-05', 'Correct filtering and ascending sorting', 'db_query'],
        ] as $idx => [$code, $name, $check]) {
            RubricCriterion::create([
                'rubric_id'      => $rubric->id,
                'skill_type'     => 'database',
                'criteria'       => $name,
                'criterion_code' => $code,
                'max_points'     => 4.0,
                'eval_type'      => 'deterministic',
                'sort_order'     => $idx + 1,
                'rule_config'    => ['check' => $check],
            ]);
        }

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'database',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $sqlPath = base_path('tests/Fixtures/Evaluation/SARAS_SQL_Test01_Buggy.sql');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'sql',
            'original_name' => 'SARAS_SQL_Test01_Buggy.sql',
            'file_path'     => $sqlPath,
            'file_size'     => filesize($sqlPath),
            'mime_type'     => 'text/plain',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(5, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        // DB-01 (4), DB-03 (4), DB-04 (4) = 12.0 / 20.0 (DB-02 fails on length 50 vs 100; DB-05 fails on >= 2 and DESC)
        $this->assertEquals(12.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(60.0, $totals['percentage_score']);
    }

    public function test_python_reference_correct_scores_20_out_of_20(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'Programming Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Valid Python syntax',
            'criterion_code' => 'PROG-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'syntax'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Function signature count_even(numbers)',
            'criterion_code' => 'PROG-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'signature', 'function_name' => 'count_even'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Six functional test cases',
            'criterion_code' => 'PROG-03',
            'max_points'     => 12.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'test_cases'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'programming',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $pyPath = base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.py');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'python',
            'original_name' => 'SARAS_Programming_01_Correct.py',
            'file_path'     => $pyPath,
            'file_size'     => filesize($pyPath),
            'mime_type'     => 'text/x-python',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(3, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        $this->assertEquals(20.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(100.0, $totals['percentage_score']);
    }

    public function test_python_reference_buggy_scores_16_out_of_20(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'Programming Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Valid Python syntax',
            'criterion_code' => 'PROG-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'syntax'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Function signature count_even(numbers)',
            'criterion_code' => 'PROG-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'signature', 'function_name' => 'count_even'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Six functional test cases',
            'criterion_code' => 'PROG-03',
            'max_points'     => 12.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'test_cases'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'programming',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $pyPath = base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Buggy.py');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'python',
            'original_name' => 'SARAS_Programming_01_Buggy.py',
            'file_path'     => $pyPath,
            'file_size'     => filesize($pyPath),
            'mime_type'     => 'text/x-python',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(3, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        // Syntax 4/4 + Signature 4/4 + 4/6 test cases (8/12) = 16.0/20.0 = 80.0%
        $this->assertEquals(16.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(80.0, $totals['percentage_score']);
    }

    public function test_java_reference_correct_scores_20_out_of_20(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'Java Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Valid Java syntax',
            'criterion_code' => 'PROG-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'syntax'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Method signature countEven(int[] numbers)',
            'criterion_code' => 'PROG-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'signature', 'function_name' => 'countEven'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Six functional test cases',
            'criterion_code' => 'PROG-03',
            'max_points'     => 12.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'test_cases'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'programming',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $javaPath = base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.java');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'java',
            'original_name' => 'SARAS_Programming_01_Correct.java',
            'file_path'     => $javaPath,
            'file_size'     => filesize($javaPath),
            'mime_type'     => 'text/x-java-source',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(3, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        $this->assertEquals(20.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(100.0, $totals['percentage_score']);
    }

    public function test_java_reference_buggy_scores_16_out_of_20(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'Java Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Valid Java syntax',
            'criterion_code' => 'PROG-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'syntax'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Method signature countEven(int[] numbers)',
            'criterion_code' => 'PROG-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'signature', 'function_name' => 'countEven'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Six functional test cases',
            'criterion_code' => 'PROG-03',
            'max_points'     => 12.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'test_cases'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'programming',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $javaPath = base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Buggy.java');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'java',
            'original_name' => 'SARAS_Programming_01_Buggy.java',
            'file_path'     => $javaPath,
            'file_size'     => filesize($javaPath),
            'mime_type'     => 'text/x-java-source',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(3, $checks);
        $this->assertSame(
            ['PROG-01' => 4.0, 'PROG-02' => 4.0, 'PROG-03' => 8.0],
            array_column($checks, 'score', 'criterion_code'),
            json_encode(array_column($checks, 'details', 'criterion_code'), JSON_THROW_ON_ERROR)
        );

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        $this->assertEquals(16.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(80.0, $totals['percentage_score']);
    }

    public function test_c_reference_correct_scores_20_out_of_20(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'C Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Valid C syntax',
            'criterion_code' => 'PROG-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'syntax'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Function signature count_even(numbers, length)',
            'criterion_code' => 'PROG-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'signature', 'function_name' => 'count_even'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Six functional test cases',
            'criterion_code' => 'PROG-03',
            'max_points'     => 12.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'test_cases'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'programming',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $cPath = base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Correct.c');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'c',
            'original_name' => 'SARAS_Programming_01_Correct.c',
            'file_path'     => $cPath,
            'file_size'     => filesize($cPath),
            'mime_type'     => 'text/x-c',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(3, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        $this->assertEquals(20.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(100.0, $totals['percentage_score']);
    }

    public function test_c_reference_buggy_scores_16_out_of_20(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        $rubric = Rubric::create([
            'exam_id'    => $this->exam->id,
            'name'       => 'C Evaluation Rubric',
            'created_by' => $this->student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Valid C syntax',
            'criterion_code' => 'PROG-01',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'syntax'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Function signature count_even(numbers, length)',
            'criterion_code' => 'PROG-02',
            'max_points'     => 4.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'signature', 'function_name' => 'count_even'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criteria'       => 'Six functional test cases',
            'criterion_code' => 'PROG-03',
            'max_points'     => 12.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 3,
            'rule_config'    => ['check' => 'test_cases'],
        ]);

        $submission = Submission::create([
            'exam_id'       => $this->exam->id,
            'student_id'    => $this->student->id,
            'skill_area'    => 'programming',
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        $cPath = base_path('tests/Fixtures/Evaluation/SARAS_Programming_01_Buggy.c');
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'c',
            'original_name' => 'SARAS_Programming_01_Buggy.c',
            'file_path'     => $cPath,
            'file_size'     => filesize($cPath),
            'mime_type'     => 'text/x-c',
        ]);

        $checks = $this->orchestrator->runDeterministicChecks($submission);
        $this->assertCount(3, $checks);

        $totals = $this->orchestrator->computeTotalsFromChecks(collect($checks));
        $this->assertEquals(16.0, $totals['awarded_points']);
        $this->assertEquals(20.0, $totals['max_points']);
        $this->assertEquals(80.0, $totals['percentage_score']);
    }

    public function test_programming_sandbox_timeout_defense(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        // Student submits infinite loop
        $infiniteLoopPy = "def count_even(numbers):\n    while True:\n        pass\n    return 0\n";
        $testCases = [
            ["name" => "loop", "values" => [2, 4], "expected" => 2],
        ];

        $res = $progSandbox->runTestSuite('python', $infiniteLoopPy, $testCases, ['timeout' => 3]);
        $this->assertFalse($res['sandbox_offline'] ?? false);
        $this->assertEquals(0, $res['passed_tests']);
        $this->assertEquals(1, $res['total_tests']);
        $this->assertStringContainsString('timeout', strtolower($res['tests'][0]['error'] ?? ''));
        $running = Process::run(['docker', 'ps', '--quiet', '--filter', 'name=^/saras-runner-' . getmypid() . '-']);
        $this->assertTrue($running->successful(), $running->errorOutput());
        $this->assertSame('', trim($running->output()), 'A sandbox container survived the timeout.');
    }

    public function test_programming_sandbox_network_isolation(): void
    {
        $progSandbox = app(ProgrammingSandboxService::class);
        if (!$progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        // Student code attempts external socket/HTTP call
        $maliciousPy = <<<'PY'
import urllib.request

def count_even(numbers):
    try:
        urllib.request.urlopen("http://example.com", timeout=2)
        return 999
    except Exception as e:
        return 0
PY;
        $testCases = [
            ["name" => "network_block", "values" => [2], "expected" => 0],
        ];

        $res = $progSandbox->runTestSuite('python', $maliciousPy, $testCases);
        $this->assertEquals(1, $res['passed_tests']);
        $this->assertEquals(0, $res['tests'][0]['actual']);
    }

    public function test_allowed_function_names_execute_in_all_three_languages(): void
    {
        $runner = app(ProgrammingSandboxService::class);
        $cases = [
            ['name' => 'late matches', 'values' => [1, 3, 5, 7, 0, -2], 'expected' => 2],
            ['name' => 'repeats', 'values' => [0, 0, 2, 1, 2], 'expected' => 4],
        ];
        foreach ([
            'python' => ['countEven', "def countEven(values: list):\n    return sum(x % 2 == 0 for x in values)"],
            'java' => ['count_even', 'public class Solution { public int count_even(int[] a) {
                int n = 0; for (int x : a) if (x % 2 == 0) n++; return n; } }'],
            'c' => ['countEven', 'int countEven(const int *a, int size) {
                int n = 0; for (int i = 0; i < size; i++) n += a[i] % 2 == 0; return n; }'],
        ] as $lang => [$name, $source]) {
            $syntax = $runner->validateSyntax($lang, $source);
            $this->assertTrue($syntax['passed'], $lang . ' ' . ($syntax['output'] ?? ''));
            $this->assertSame([$name], $syntax['entry_points'], $lang);
            $suite = $runner->runTestSuite($lang, $source, $cases, ['entry_points' => $syntax['entry_points']]);
            $this->assertSame(2, $suite['passed_tests'], $lang);
        }
    }

    public function test_alternative_programs_and_invalid_python_results(): void
    {
        $runner = app(ProgrammingSandboxService::class);
        $cases = [
            ['name' => 'empty', 'values' => [], 'expected' => 0],
            ['name' => 'one', 'values' => [-5, 0, 7], 'expected' => 1],
            ['name' => 'mixed', 'values' => [-2, -2, 3, 0, 4], 'expected' => 4],
        ];
        foreach ([
            ['python', "def count_even(xs):\n    return len([x for x in xs if not x & 1])", 3],
            ['java', 'public class Solution { public int countEven(int[] a) {
                return (int) java.util.Arrays.stream(a).filter(x -> x % 2 == 0).count(); } }', 3],
            ['c', 'int count_even(int *a, int n) {
                return n == 0 ? 0 : !(a[0] & 1) + count_even(a + 1, n - 1); }', 3],
            ['python', "def count_even(xs):\n    return any(x % 2 == 0 for x in xs)", 0],
            ['python', "def count_even(xs):\n    pass", 0],
        ] as [$language, $source, $expected]) {
            $result = $runner->runTestSuite($language, $source, $cases);
            $this->assertTrue($result['success'], $language . ' ' . ($result['error'] ?? ''));
            $this->assertSame($expected, $result['passed_tests'], $language);
        }
        $this->assertFalse($runner->validateSyntax('python', "def count_even(xs):\n")['passed']);
    }

    public function test_signature_requires_callable_arguments_and_not_just_a_matching_name(): void
    {
        $runner = app(ProgrammingSandboxService::class);
        foreach ([
            ['python', "def count_even():\n    return 3"],
            ['python', "def countEven(values, *, required):\n    return required"],
            ['python', "# def count_even(numbers):\ndef unrelated(numbers):\n    return 0"],
            ['c', 'int count_even(int n) { return n; }'],
            ['java', 'public class Solution { public int countEven(int n) { return n; } }'],
        ] as [$lang, $source]) {
            $syntax = $runner->validateSyntax($lang, $source);
            $this->assertTrue($syntax['passed'], $lang . ' ' . ($syntax['output'] ?? ''));
            $this->assertSame([], $syntax['entry_points'], $source);
        }
    }

    public function test_query_uses_final_order_and_additional_records_without_changing_data_credit(): void
    {
        $sandbox = app(DatabaseSandboxService::class);
        $source = file_get_contents(base_path('tests/Fixtures/Evaluation/SARAS_SQL_Test01_Correct.sql'));
        $rows = [['101', 'Ana Cruz', '1'], ['102', 'Ben Santos', '2'], ['103', 'Cara Reyes', '2'], ['104', 'Dan Lim', '3']];
        foreach ([
            ['ORDER BY student_id', true, true],
            ['ORDER BY students.student_id ASC', true, true],
            ['ORDER BY (students.student_id) ASC', true, true],
            ['ORDER BY 1 ASC', true, true],
            ['ORDER BY 1 ASC LIMIT 2', false, false],
            ['ORDER BY student_id ASC; SELECT student_id, full_name FROM students WHERE year_level = 2', false, null],
        ] as [$order, $expected, $probe]) {
            $result = $sandbox->evaluateSubmission(
                42, str_replace('ORDER BY student_id ASC', $order, $source), expectedRows: $rows,
                expectedQuery: [['102', 'Ben Santos'], ['103', 'Cara Reyes']], checkAdditionalStudents: true
            );
            $this->assertTrue($result['data_ok'], $order);
            $this->assertSame($expected, $result['query_ok'], $order);
            $this->assertSame($probe, $result['additional_rows_ok'], $order);
        }
    }

    public function test_database_sandbox_disposable_user_and_isolation(): void
    {
        $dbSandbox = app(DatabaseSandboxService::class);
        if (!$dbSandbox->isAvailable()) {
            $this->markTestSkipped('MySQL evaluation container not available');
        }

        $sqlPath = base_path('tests/Fixtures/Evaluation/SARAS_SQL_Test01_Correct.sql');
        $sqlContent = file_get_contents($sqlPath);
        $res = $dbSandbox->evaluateSubmission(
            99999,
            $sqlContent,
            [
                'student_id' => ['int', 'NULL', 'NO', 'PRI'],
                'full_name'  => ['varchar', '100', 'NO', ''],
                'year_level' => ['int', 'NULL', 'NO', ''],
            ],
            [
                ['101', 'Ana Cruz', '1'],
                ['102', 'Ben Santos', '2'],
                ['103', 'Cara Reyes', '2'],
                ['104', 'Dan Lim', '3'],
            ],
            [
                ['102', 'Ben Santos'],
                ['103', 'Cara Reyes'],
            ],
            ['student_id', 'full_name'],
            'students'
        );

        $this->assertTrue($res['table_created']);
        $this->assertTrue($res['schema_ok']);
        $this->assertTrue($res['data_ok']);
        $this->assertTrue($res['projection_ok']);
        $this->assertTrue($res['query_ok']);

        $this->assertNotEmpty($res['database']);
        $this->assertNotEmpty($res['user']);
        $evaluation = DB::connection('eval_mysql');
        $this->assertFalse($evaluation->table('information_schema.schemata')->where('schema_name', $res['database'])->exists());
        $this->assertFalse($evaluation->table('mysql.user')->where('user', $res['user'])->exists());
    }
}
