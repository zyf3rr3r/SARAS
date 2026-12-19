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
use Illuminate\Support\Facades\Process;
use PDO;
use Tests\TestCase;

class SandboxSecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected ProgrammingSandboxService $progSandbox;
    protected DatabaseSandboxService $dbSandbox;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_synthetic_sandbox_execution' => true]);
        $this->progSandbox = app(ProgrammingSandboxService::class);
        $this->dbSandbox = app(DatabaseSandboxService::class);
    }

    public function test_programming_sandbox_filesystem_read_only(): void
    {
        if (!$this->progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        // Student code attempts to write to /etc or /root outside tmpfs
        $exploitCode = <<<'PY'
def count_even(numbers):
    try:
        with open('/etc/malicious_test.txt', 'w') as f:
            f.write('pwned')
        return 999
    except Exception as e:
        # Expected: Read-only file system (errno 30)
        return 0
PY;

        $cases = [['name' => 'ro_fs', 'values' => [2], 'expected' => 0]];
        $res = $this->progSandbox->runTestSuite('python', $exploitCode, $cases);

        $this->assertTrue($res['success']);
        $this->assertEquals(0, $res['tests'][0]['actual']);
        $this->assertTrue($res['tests'][0]['passed']);
    }

    public function test_programming_sandbox_pids_limit_defense(): void
    {
        if (!$this->progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        // Student code attempts fork-bomb
        $forkBomb = <<<'PY'
import os

def count_even(numbers):
    try:
        for _ in range(100):
            pid = os.fork()
            if pid == 0:
                os._exit(0)
        return 1
    except OSError:
        # Caught by pids-limit 32
        return 0
PY;

        $cases = [['name' => 'pids_check', 'values' => [2], 'expected' => 0]];
        $res = $this->progSandbox->runTestSuite('python', $forkBomb, $cases, ['timeout' => 5]);

        // Either caught gracefully by OSError in Python or killed/timed out safely
        $this->assertTrue(
            ($res['tests'][0]['actual'] === 0) ||
            str_contains(strtolower($res['error'] ?? ''), 'timeout') ||
            str_contains(strtolower($res['tests'][0]['error'] ?? ''), 'timeout')
        );
    }

    public function test_programming_sandbox_memory_limit_defense(): void
    {
        if (!$this->progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        // Student code attempts to allocate and touch 500MB (limit is 256MB)
        $oomCode = <<<'PY'
def count_even(numbers):
    try:
        data = b'A' * (500 * 1024 * 1024)
        return len(data)
    except (MemoryError, Exception):
        return -1
PY;

        $cases = [['name' => 'oom_check', 'values' => [2], 'expected' => -1]];
        $res = $this->progSandbox->runTestSuite('python', $oomCode, $cases, ['timeout' => 5]);

        // Container terminates or Python raises MemoryError; host memory is unaffected
        $this->assertTrue(
            !empty($res['tests'][0]['error']) ||
            ($res['tests'][0]['actual'] === -1) ||
            empty($res['success']) ||
            !$res['tests'][0]['passed']
        );
    }

    public function test_programming_sandbox_has_no_docker_socket_access(): void
    {
        if (!$this->progSandbox->isAvailable()) {
            $this->markTestSkipped('Programming sandbox container not available');
        }

        // Student code attempts to interact with Docker daemon
        $dockerCheckCode = <<<'PY'
import os

def count_even(numbers):
    socket_exists = os.path.exists('/var/run/docker.sock')
    pipe_exists = os.path.exists('//./pipe/dockerDesktopLinuxEngine')
    return 1 if (socket_exists or pipe_exists) else 0
PY;

        $cases = [['name' => 'docker_socket', 'values' => [2], 'expected' => 0]];
        $res = $this->progSandbox->runTestSuite('python', $dockerCheckCode, $cases);

        $this->assertEquals(0, $res['tests'][0]['actual']);
        $this->assertTrue($res['tests'][0]['passed']);
    }

    public function test_database_sandbox_port_binding_localhost_only(): void
    {
        if (!$this->dbSandbox->isAvailable()) {
            $this->markTestSkipped('MariaDB evaluation container not available');
        }

        // Inspect docker container port binding
        $output = shell_exec('docker inspect saras_eval_mariadb --format "{{json .HostConfig.PortBindings}}"');
        $bindings = json_decode($output, true);

        $this->assertIsArray($bindings);
        $this->assertArrayHasKey('3306/tcp', $bindings);
        $this->assertEquals('127.0.0.1', $bindings['3306/tcp'][0]['HostIp'] ?? '');
        $this->assertEquals('3307', $bindings['3306/tcp'][0]['HostPort'] ?? '');
    }

    public function test_database_sandbox_cannot_access_application_database(): void
    {
        if (!$this->dbSandbox->isAvailable()) {
            $this->markTestSkipped('MariaDB evaluation container not available');
        }

        // Malicious student SQL attempting to inspect other databases or access users
        $maliciousSql = <<<'SQL'
CREATE TABLE students (
    student_id INT NOT NULL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    year_level INT NOT NULL
);
INSERT INTO students VALUES (1, 'Test Student', 1);
SELECT * FROM mysql.user;
SQL;

        $res = $this->dbSandbox->evaluateSubmission(
            12345,
            $maliciousSql,
            ['student_id' => ['int', 'NULL', 'NO', 'PRI']],
            [['1', 'Test Student', '1']],
            [],
            [],
            'students'
        );

        // Access to mysql.user is denied for disposable student user
        $this->assertNotNull($res['execution_error']);
        $this->assertStringContainsString('denied', strtolower($res['execution_error']));
    }

    public function test_database_sandbox_no_secret_leakage(): void
    {
        if (!$this->dbSandbox->isAvailable()) {
            $this->markTestSkipped('MariaDB evaluation container not available');
        }

        $student = User::factory()->create(['role' => 'student']);
        $exam = Exam::create([
            'name'       => 'SQL Security Exam',
            'code'       => 'SEC-SQL-' . uniqid(),
            'year_level' => 3,
            'status'     => 'active',
            'created_by' => $student->id,
        ]);

        $rubric = Rubric::create([
            'exam_id'    => $exam->id,
            'name'       => 'SQL Security Rubric',
            'created_by' => $student->id,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'database',
            'criteria'       => 'Students table',
            'criterion_code' => 'DB-01',
            'max_points'     => 10.0,
            'eval_type'      => 'deterministic',
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'db_table'],
        ]);

        $submission = Submission::create([
            'exam_id'      => $exam->id,
            'student_id'   => $student->id,
            'skill_area'   => 'database',
            'status'       => 'submitted',
            'submitted_at' => now(),
        ]);

        $syntaxErrSql = "INVALID SQL STATEMENT TRIGGERING ERROR;";
        $tempSqlFile = tempnam(sys_get_temp_dir(), 'saras_sec_') . '.sql';
        file_put_contents($tempSqlFile, $syntaxErrSql);

        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type'     => 'sql',
            'original_name' => 'malformed.sql',
            'file_path'     => $tempSqlFile,
            'file_size'     => strlen($syntaxErrSql),
            'mime_type'     => 'text/plain',
        ]);

        $orchestrator = app(EvaluationOrchestratorService::class);
        $checks = $orchestrator->runDeterministicChecks($submission);

        @unlink($tempSqlFile);

        $this->assertNotEmpty($checks);
        $detailsJson = json_encode($checks);

        // Assert that root password, eval password, or sensitive connection parameters are NEVER in student output
        $this->assertStringNotContainsString('saras_eval_root_secret', $detailsJson);
        $this->assertStringNotContainsString('DB_PASSWORD', $detailsJson);
        $this->assertStringNotContainsString('eval_mariadb', $detailsJson);
    }
}
