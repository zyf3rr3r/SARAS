<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Exam;
use App\Models\Program;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\User;
use App\Models\UserAccessScope;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OversightAuditLogScopingTest extends TestCase
{
    use RefreshDatabase;

    public function test_dean_and_program_chair_audit_logs_and_kpis_are_strictly_scoped_without_cross_unit_leakage(): void
    {
        $ccis = Department::create(['code' => 'CCIS', 'name' => 'College of Computing', 'is_active' => true]);
        $cba = Department::create(['code' => 'CBA', 'name' => 'College of Business', 'is_active' => true]);
        $bsit = Program::create(['department_id' => $ccis->id, 'code' => 'BSIT', 'name' => 'BS IT', 'is_active' => true]);
        $bscs = Program::create(['department_id' => $ccis->id, 'code' => 'BSCS', 'name' => 'BS CS', 'is_active' => true]);
        $bsba = Program::create(['department_id' => $cba->id, 'code' => 'BSBA', 'name' => 'BS BA', 'is_active' => true]);

        $admin = User::create([
            'name' => 'EDP Admin', 'email' => 'audit-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $proctor = User::create([
            'name' => 'Proctor', 'email' => 'audit-proctor@saras.test', 'password' => bcrypt('password123'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Student', 'email' => 'audit-student@saras.test', 'password' => bcrypt('password123'), 'role' => 'student',
        ]);
        $chairBsit = User::create([
            'name' => 'BSIT Chair', 'email' => 'audit-chair-bsit@saras.test', 'password' => bcrypt('password123'),
            'role' => 'program_chair', 'department_id' => $ccis->id, 'program_id' => $bsit->id,
        ]);
        $deanCcis = User::create([
            'name' => 'CCIS Dean', 'email' => 'audit-dean-ccis@saras.test', 'password' => bcrypt('password123'),
            'role' => 'dean', 'department_id' => $ccis->id,
        ]);

        UserAccessScope::create([
            'user_id' => $chairBsit->id, 'department_id' => $ccis->id, 'program_id' => $bsit->id, 'scope_role' => 'oversight',
        ]);
        UserAccessScope::create([
            'user_id' => $deanCcis->id, 'department_id' => $ccis->id, 'scope_role' => 'oversight',
        ]);

        $bsitExam = Exam::create([
            'name' => 'BSIT Exam', 'code' => 'AUD-BSIT', 'status' => 'active',
            'department_id' => $ccis->id, 'program_id' => $bsit->id,
        ]);
        $bscsExam = Exam::create([
            'name' => 'BSCS Exam', 'code' => 'AUD-BSCS', 'status' => 'active',
            'department_id' => $ccis->id, 'program_id' => $bscs->id,
        ]);
        $bsbaExam = Exam::create([
            'name' => 'BSBA Exam', 'code' => 'AUD-BSBA', 'status' => 'active',
            'department_id' => $cba->id, 'program_id' => $bsba->id,
        ]);

        $bsitSub = Submission::create([
            'student_id' => $student->id, 'exam_id' => $bsitExam->id, 'skill_area' => 'word', 'status' => 'submitted', 'submitted_at' => now(),
        ]);

        $bsitLog = AuditLog::create([
            'user_id' => $proctor->id, 'action' => 'proctor_validation', 'resource_type' => 'Submission', 'resource_id' => $bsitSub->id,
        ]);
        $bscsLog = AuditLog::create([
            'user_id' => $admin->id, 'action' => 'create_exam', 'resource_type' => 'Exam', 'resource_id' => $bscsExam->id,
        ]);
        $bsbaLog = AuditLog::create([
            'user_id' => $admin->id, 'action' => 'create_exam', 'resource_type' => 'Exam', 'resource_id' => $bsbaExam->id,
        ]);
        $systemSecurityLog = AuditLog::create([
            'user_id' => $admin->id, 'action' => 'create_user', 'resource_type' => 'User', 'resource_id' => $student->id,
        ]);

        // BSIT Chair sees ONLY BSIT log and KPI total_events = 1 (no BSCS, BSBA, or User/security leakage)
        $chairRes = $this->actingAs($chairBsit, 'api')->getJson('/api/admin/audit-logs')->assertOk();
        $chairRes->assertJsonPath('total', 1)
            ->assertJsonPath('kpis.total_events', 1)
            ->assertJsonPath('kpis.evaluation_events', 1)
            ->assertJsonPath('data.0.id', $bsitLog->id);

        // BSIT Chair can read own-scope detail, gets 403 on sibling-program, cross-department, and system logs
        $this->actingAs($chairBsit, 'api')->getJson("/api/admin/audit-logs/{$bsitLog->id}")->assertOk();
        $this->actingAs($chairBsit, 'api')->getJson("/api/admin/audit-logs/{$bscsLog->id}")->assertForbidden();
        $this->actingAs($chairBsit, 'api')->getJson("/api/admin/audit-logs/{$bsbaLog->id}")->assertForbidden();
        $this->actingAs($chairBsit, 'api')->getJson("/api/admin/audit-logs/{$systemSecurityLog->id}")->assertForbidden();

        // CCIS Dean sees BSIT + BSCS logs (total = 2), NOT CBA/BSBA or User/security logs
        $deanRes = $this->actingAs($deanCcis, 'api')->getJson('/api/admin/audit-logs')->assertOk();
        $deanRes->assertJsonPath('total', 2)
            ->assertJsonPath('kpis.total_events', 2);
        $this->actingAs($deanCcis, 'api')->getJson("/api/admin/audit-logs/{$bsbaLog->id}")->assertForbidden();
        $this->actingAs($deanCcis, 'api')->getJson("/api/admin/audit-logs/{$systemSecurityLog->id}")->assertForbidden();

        // Proctor and Student are still blocked from admin audit logs
        $this->actingAs($proctor, 'api')->getJson('/api/admin/audit-logs')->assertForbidden();
        $this->actingAs($student, 'api')->getJson('/api/admin/audit-logs')->assertForbidden();

        // EDP Admin retains full visibility across all 4 logs
        $this->actingAs($admin, 'api')->getJson('/api/admin/audit-logs')
            ->assertOk()
            ->assertJsonPath('total', 4)
            ->assertJsonPath('kpis.total_events', 4);
    }
}
