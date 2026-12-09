<?php

namespace Tests\Feature;

use App\Models\DeterministicCheck;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Services\DatabaseSandboxService;
use App\Services\EvaluationOrchestratorService;
use App\Services\FileParserService;
use App\Services\Judge0Service;
use App\Services\OllamaService;
use App\Services\ProgrammingSandboxService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UnsafeHostExecutionContainmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_offline_programming_sandbox_marks_syntax_and_tests_as_error_with_null_score(): void
    {
        Storage::fake('local');

        $student = User::create([
            'name'       => 'Fixture Student One',
            'email'      => 'fixture.student1@example.test',
            'student_id' => 'FIX-2026-001',
            'password'   => Hash::make('Password123!'),
            'role'       => 'student',
        ]);

        $exam = Exam::create([
            'name'   => 'Fixture Programming Exam',
            'code'   => 'FIX-PROG-01',
            'status' => 'active',
        ]);

        ExamSkill::create([
            'exam_id'              => $exam->id,
            'skill_type'           => 'programming',
            'programming_language' => 'python',
            'enabled'              => true,
        ]);

        $rubric = Rubric::create([
            'exam_id' => $exam->id,
            'name'    => 'Fixture Programming Rubric',
            'version' => 1,
            'status'  => 'approved',
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'PROG-01',
            'skill_type'     => 'programming',
            'eval_type'      => 'deterministic',
            'criteria'       => 'Python Syntax Compilation',
            'description'    => 'Code compiles without syntax errors.',
            'rule_config'    => ['check' => 'syntax_valid'],
            'max_points'     => 10,
            'weight'         => 50,
            'sort_order'     => 1,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'PROG-03',
            'skill_type'     => 'programming',
            'eval_type'      => 'deterministic',
            'criteria'       => 'Functional Test Cases',
            'description'    => 'Code passes functional tests.',
            'rule_config'    => ['check' => 'test_cases'],
            'max_points'     => 10,
            'weight'         => 50,
            'sort_order'     => 2,
        ]);

        $submission = Submission::create([
            'student_id'   => $student->id,
            'exam_id'      => $exam->id,
            'rubric_id'    => $rubric->id,
            'rubric_version' => 1,
            'skill_area'   => 'programming',
            'status'       => 'queued',
            'submitted_at' => now(),
        ]);

        $relPath = "submissions/{$submission->id}/solution.py";
        Storage::disk('local')->put($relPath, "def count_even(nums):\n    return sum(1 for n in nums if n % 2 == 0)\n");

        SubmissionFile::create([
            'submission_id'    => $submission->id,
            'file_type'        => 'py',
            'file_path'        => $relPath,
            'original_name'    => 'solution.py',
            'file_size'        => 72,
            'mime_type'        => 'text/x-python',
            'file_hash_sha256' => hash('sha256', 'solution.py'),
        ]);

        $offlineJudge0 = $this->getMockBuilder(Judge0Service::class)
            ->onlyMethods(['execute'])
            ->getMock();
        $offlineJudge0->method('execute')->willReturn([
            'success' => false,
            'error'   => 'Judge0 offline',
        ]);

        $offlineProgSandbox = $this->getMockBuilder(ProgrammingSandboxService::class)
            ->onlyMethods(['isAvailable'])
            ->getMock();
        $offlineProgSandbox->method('isAvailable')->willReturn(false);

        $offlineDbSandbox = $this->getMockBuilder(DatabaseSandboxService::class)
            ->onlyMethods(['isAvailable'])
            ->getMock();
        $offlineDbSandbox->method('isAvailable')->willReturn(false);

        $orchestrator = new EvaluationOrchestratorService(
            app(OllamaService::class),
            $offlineJudge0,
            app(FileParserService::class),
            $offlineDbSandbox,
            $offlineProgSandbox
        );

        $orchestrator->runDeterministicChecks($submission->fresh());

        $syntaxCheck = DeterministicCheck::where('submission_id', $submission->id)
            ->where('criterion_code', 'PROG-01')
            ->firstOrFail();
        $testCheck = DeterministicCheck::where('submission_id', $submission->id)
            ->where('criterion_code', 'PROG-03')
            ->firstOrFail();

        $this->assertSame('ERROR', $syntaxCheck->evaluation_status);
        $this->assertNull($syntaxCheck->score);

        $this->assertSame('ERROR', $testCheck->evaluation_status);
        $this->assertNull($testCheck->score);
    }

    public function test_offline_sql_sandbox_marks_database_criteria_as_error_with_null_score(): void
    {
        Storage::fake('local');

        $student = User::create([
            'name'       => 'Fixture Student Two',
            'email'      => 'fixture.student2@example.test',
            'student_id' => 'FIX-2026-002',
            'password'   => Hash::make('Password123!'),
            'role'       => 'student',
        ]);

        $exam = Exam::create([
            'name'   => 'Fixture SQL Exam',
            'code'   => 'FIX-DB-01',
            'status' => 'active',
        ]);

        ExamSkill::create([
            'exam_id'    => $exam->id,
            'skill_type' => 'database',
            'enabled'    => true,
        ]);

        $rubric = Rubric::create([
            'exam_id' => $exam->id,
            'name'    => 'Fixture DB Rubric',
            'version' => 1,
            'status'  => 'approved',
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'DB-01',
            'skill_type'     => 'database',
            'eval_type'      => 'deterministic',
            'criteria'       => 'Table Definition',
            'description'    => 'Creates required table.',
            'rule_config'    => ['check' => 'db_table'],
            'max_points'     => 10,
            'weight'         => 100,
            'sort_order'     => 1,
        ]);

        $submission = Submission::create([
            'student_id'     => $student->id,
            'exam_id'        => $exam->id,
            'rubric_id'      => $rubric->id,
            'rubric_version' => 1,
            'skill_area'     => 'database',
            'status'         => 'queued',
            'submitted_at'   => now(),
        ]);

        $relPath = "submissions/{$submission->id}/schema.sql";
        Storage::disk('local')->put($relPath, "CREATE TABLE students (student_id INT PRIMARY KEY);\n");

        SubmissionFile::create([
            'submission_id'    => $submission->id,
            'file_type'        => 'sql',
            'file_path'        => $relPath,
            'original_name'    => 'schema.sql',
            'file_size'        => 51,
            'mime_type'        => 'text/plain',
            'file_hash_sha256' => hash('sha256', 'schema.sql'),
        ]);

        $offlineDbSandbox = $this->getMockBuilder(DatabaseSandboxService::class)
            ->onlyMethods(['isAvailable'])
            ->getMock();
        $offlineDbSandbox->method('isAvailable')->willReturn(false);

        $orchestrator = new EvaluationOrchestratorService(
            app(OllamaService::class),
            app(Judge0Service::class),
            app(FileParserService::class),
            $offlineDbSandbox,
            app(ProgrammingSandboxService::class)
        );

        $orchestrator->runDeterministicChecks($submission->fresh());

        $check = DeterministicCheck::where('submission_id', $submission->id)
            ->where('criterion_code', 'DB-01')
            ->firstOrFail();

        $this->assertSame('ERROR', $check->evaluation_status);
        $this->assertNull($check->score);
    }

    public function test_file_parser_disables_zip_extraction_and_detects_php_syntax_without_host_exec(): void
    {
        $parser = new FileParserService();

        $zipResult = $parser->extractZip('nonexistent.zip');
        $this->assertSame([], $zipResult['files']);
        $this->assertStringContainsString('disabled', $zipResult['error']);

        $brokenPhp = tempnam(sys_get_temp_dir(), 'saras_php_') . '.php';
        file_put_contents($brokenPhp, "<?php\nfunction broken( { echo 'hi'; }\n");
        try {
            $parsed = $parser->parseWebProjectFiles([$brokenPhp]);
            $this->assertTrue($parsed['php']['has_php']);
            $this->assertFalse($parsed['php']['syntax_valid']);
            $this->assertNotEmpty($parsed['php']['syntax_errors']);
        } finally {
            @unlink($brokenPhp);
        }
    }
}
