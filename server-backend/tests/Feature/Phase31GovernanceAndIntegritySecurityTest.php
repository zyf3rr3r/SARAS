<?php

namespace Tests\Feature;

use App\Models\ActiveAssessmentSession;
use App\Models\AuditLog;
use App\Models\Department;
use App\Models\DeterministicCheck;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\FinalScore;
use App\Models\Program;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Models\UserAccessScope;
use App\Support\ProctorAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use LogicException;
use Tests\TestCase;

class Phase31GovernanceAndIntegritySecurityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    public function test_edp_cannot_mutate_delete_reprocess_confirmed_records_or_be_assigned_as_proctor(): void
    {
        $edp = User::create([
            'name' => 'Fixture EDP Admin', 'email' => 'edp.gov@example.test',
            'password' => Hash::make('Password123!'), 'role' => 'edp',
        ]);
        $proctor = User::create([
            'name' => 'Fixture Gov Proctor', 'email' => 'proc.gov@example.test',
            'password' => Hash::make('Password123!'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Fixture Gov Student', 'email' => 'stud.gov@example.test',
            'student_id' => 'FIX-GOV-01', 'password' => Hash::make('Password123!'), 'role' => 'student',
        ]);

        $room = Room::create(['name' => 'Fixture Lab G', 'capacity' => 25]);
        $exam = Exam::create(['name' => 'Fixture Gov Exam', 'code' => 'FIX-GOV-EXAM', 'status' => 'active']);
        $assignment = RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
            'exam_id' => $exam->id, 'room_id' => $room->id,
        ]);

        // EDP/Admin cannot appear in Proctor roster selector or be assigned as proctor_user_id
        $proctorsList = $this->actingAs($edp, 'api')->getJson('/api/admin/proctors')->assertOk()->json();
        $this->assertNotContains($edp->id, array_column($proctorsList, 'id'));
        $this->assertContains($proctor->id, array_column($proctorsList, 'id'));

        $this->actingAs($edp, 'api')->postJson('/api/admin/proctor-rosters/bulk-assign', [
            'exam_id'         => $exam->id,
            'room_id'         => $room->id,
            'proctor_user_id' => $edp->id,
            'assignment_ids'  => [$assignment->id],
        ])->assertStatus(422);

        // Confirmed academic submission is strictly locked against EDP status mutation, deletion, and automated reprocessing
        $submission = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id,
            'skill_area' => 'word', 'status' => 'graded', 'submitted_at' => now(),
        ]);
        $check = DeterministicCheck::create([
            'submission_id' => $submission->id, 'criterion_code' => 'W-01',
            'check_type' => 'word_rubric', 'status' => 'passed', 'evaluation_status' => 'MET',
            'score' => 90, 'max_score' => 100,
        ]);
        $score = FinalScore::create([
            'submission_id' => $submission->id, 'proctor_score' => 90, 'final_score' => 90,
            'max_points' => 100, 'status' => 'confirmed', 'reviewed_by' => $proctor->id, 'confirmed_at' => now(),
        ]);

        $this->actingAs($edp, 'api')->putJson("/api/submissions/{$submission->id}", ['status' => 'queued'])->assertForbidden();
        $this->actingAs($edp, 'api')->deleteJson("/api/submissions/{$submission->id}")->assertForbidden();
        $this->actingAs($edp, 'api')->postJson("/api/submissions/{$submission->id}/run-checks")->assertForbidden();
        $this->actingAs($edp, 'api')->postJson("/api/submissions/{$submission->id}/run-ai-assessment")->assertForbidden();
        $this->actingAs($edp, 'api')->postJson("/api/submissions/{$submission->id}/grade")->assertForbidden();

        // Academic records remain intact
        $this->assertSame('graded', $submission->fresh()->status);
        $this->assertSame(90.0, (float) $score->fresh()->final_score);
        $this->assertDatabaseHas('deterministic_checks', ['id' => $check->id, 'score' => 90]);

        // Officially released FinalScore cannot be overwritten directly even by Proctor
        $score->update(['is_released' => true, 'released_by' => $proctor->id, 'released_at' => now()]);
        $this->actingAs($proctor, 'api')->putJson("/api/proctor/submissions/{$submission->id}/review", [
            'proctor_score' => 50,
            'remark'        => 'Unauthorized post-release overwrite attempt',
        ])->assertStatus(409);
        $this->assertSame(90.0, (float) $score->fresh()->final_score);
    }

    public function test_granular_oversight_permissions_enforce_institutional_lock_scoping_and_no_self_escalation(): void
    {
        $ccis = Department::create(['code' => 'CCIS-G', 'name' => 'Computing', 'is_active' => true]);
        $cba = Department::create(['code' => 'CBA-G', 'name' => 'Business', 'is_active' => true]);
        $bsit = Program::create(['department_id' => $ccis->id, 'code' => 'BSIT-G', 'name' => 'BS IT', 'is_active' => true]);
        $bsba = Program::create(['department_id' => $cba->id, 'code' => 'BSBA-G', 'name' => 'BS BA', 'is_active' => true]);

        $edp = User::create([
            'name' => 'Fixture EDP', 'email' => 'edp.perm@example.test',
            'password' => Hash::make('Password123!'), 'role' => 'edp',
        ]);
        $proctor = User::create([
            'name' => 'Fixture Proctor', 'email' => 'proctor.perm@example.test',
            'password' => Hash::make('Password123!'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Fixture Student', 'email' => 'student.perm@example.test',
            'student_id' => 'FIX-PERM-01', 'password' => Hash::make('Password123!'), 'role' => 'student',
            'department_id' => $ccis->id, 'program_id' => $bsit->id,
        ]);

        // Self-escalation check: EDP cannot alter own role or grant own access_scopes
        $this->actingAs($edp, 'api')->putJson("/api/admin/users/{$edp->id}", [
            'access_scopes' => [['department_id' => $ccis->id, 'can_release_results' => true]],
        ])->assertForbidden();

        // Create synthetic Dean via AdminController API with granular scope flags
        $deanResp = $this->actingAs($edp, 'api')->postJson('/api/admin/users', [
            'name'          => 'Fixture Synthetic Dean',
            'email'         => 'dean.perm@example.test',
            'password'      => 'Password123!',
            'role'          => 'dean',
            'department_id' => $ccis->id,
            'program_id'    => $bsit->id,
            'access_scopes' => [[
                'department_id'       => $ccis->id,
                'program_id'          => $bsit->id,
                'can_validate_scores' => true,
                'can_modify_scores'   => false,
                'can_release_results' => true,
            ]],
        ])->assertCreated();

        $dean = User::findOrFail($deanResp->json('id'));
        $this->assertDatabaseHas('user_access_scopes', [
            'user_id'             => $dean->id,
            'department_id'       => $ccis->id,
            'program_id'          => $bsit->id,
            'can_validate_scores' => 1,
            'can_modify_scores'   => 0,
            'can_release_results' => 1,
            'can_edit_rubrics'    => 0,
        ]);

        // Set up in-scope CCIS/BSIT submission & cross-unit CBA/BSBA submission
        $cycle = RevalidaCycle::create(['school_year_label' => 'SY-PERM-G', 'status' => 'active', 'is_active' => true]);
        $room = Room::create(['name' => 'Fixture Lab Perm', 'capacity' => 30]);
        $inScopeExam = Exam::create([
            'revalida_cycle_id' => $cycle->id, 'department_id' => $ccis->id, 'program_id' => $bsit->id,
            'name' => 'BSIT Exam', 'code' => 'FIX-BSIT-P', 'status' => 'active',
        ]);
        $outScopeExam = Exam::create([
            'revalida_cycle_id' => $cycle->id, 'department_id' => $cba->id, 'program_id' => $bsba->id,
            'name' => 'BSBA Exam', 'code' => 'FIX-BSBA-P', 'status' => 'active',
        ]);
        ExamSkill::create(['exam_id' => $inScopeExam->id, 'skill_type' => 'word', 'enabled' => true]);
        $rubric = Rubric::create(['exam_id' => $inScopeExam->id, 'name' => 'BSIT Rubric', 'status' => 'approved']);
        $crit = RubricCriterion::create(['rubric_id' => $rubric->id, 'skill_type' => 'word', 'criterion_code' => 'W1', 'criteria' => 'Doc', 'max_points' => 100, 'weight' => 100, 'eval_type' => 'deterministic']);
        StudentRevalidaAssignment::create(['student_id' => $student->id, 'revalida_cycle_id' => $cycle->id, 'status' => 'assigned']);
        RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
            'exam_id' => $inScopeExam->id, 'room_id' => $room->id,
        ]);
        $sub = Submission::create([
            'student_id' => $student->id, 'exam_id' => $inScopeExam->id, 'rubric_id' => $rubric->id,
            'skill_area' => 'word', 'status' => 'provisional', 'submitted_at' => now(),
        ]);
        SubmissionFile::create(['submission_id' => $sub->id, 'file_type' => 'docx', 'file_path' => 'submissions/p.docx', 'original_name' => 'p.docx', 'file_size' => 100]);
        DeterministicCheck::create([
            'submission_id' => $sub->id, 'rubric_criterion_id' => $crit->id, 'criterion_code' => 'W1',
            'check_type' => 'word_rubric', 'status' => 'passed', 'evaluation_status' => 'MET', 'score' => 88, 'max_score' => 100,
        ]);
        FinalScore::create(['submission_id' => $sub->id, 'ai_score' => 88, 'final_score' => 88, 'max_points' => 100, 'status' => 'provisional']);

        // 1. Institutional activation lock defaults to FALSE -> Dean cannot validate or release, and /auth/me reports false
        $this->assertFalse(ProctorAccess::isExpandedOversightAuthorityEnabled());
        $this->actingAs($dean, 'api')->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('capabilities.expanded_oversight_authority_enabled', false)
            ->assertJsonPath('capabilities.can_validate_scores', false)
            ->assertJsonPath('capabilities.can_release_results', false);

        $this->actingAs($dean, 'api')->postJson("/api/submissions/{$sub->id}/confirm-score", [])->assertForbidden();
        $this->actingAs($dean, 'api')->postJson("/api/proctor/students/{$student->id}/release", [
            'cycle_id' => $cycle->id, 'exam_id' => $inScopeExam->id,
        ])->assertForbidden();

        // 2. Enable institutional activation lock synthetically -> granular flags apply strictly within scope
        config(['saras.enable_expanded_oversight_authority' => true]);

        $this->actingAs($dean, 'api')->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('capabilities.expanded_oversight_authority_enabled', true)
            ->assertJsonPath('capabilities.can_validate_scores', true)
            ->assertJsonPath('capabilities.can_modify_scores', false)
            ->assertJsonPath('capabilities.can_release_results', true);

        // Cannot modify score because can_modify_scores = false
        $this->actingAs($dean, 'api')->putJson("/api/proctor/submissions/{$sub->id}/review", [
            'proctor_score' => 95, 'remark' => 'Attempted unauthorized score edit',
        ])->assertForbidden();

        // CAN validate unchanged baseline score (can_validate_scores = true)
        $this->actingAs($dean, 'api')->postJson("/api/submissions/{$sub->id}/confirm-score", [
            'feedback' => 'Validated by authorized synthetic Dean.',
        ])->assertOk()
            ->assertJsonPath('final_score.status', 'confirmed');

        // CAN release in-scope result (can_release_results = true)
        $this->actingAs($dean, 'api')->postConfirmedRelease("/api/proctor/students/{$student->id}/release", [
            'cycle_id' => $cycle->id, 'exam_id' => $inScopeExam->id,
        ])->assertOk()
            ->assertJsonPath('released_count', 1);

        // Student sees official result validated & released by institutionally authorized Dean
        $this->actingAs($student, 'api')
            ->getJson("/api/results/student/{$student->id}/summary?cycle_id={$cycle->id}&exam_id={$inScopeExam->id}")
            ->assertOk()
            ->assertJsonPath('is_released', true)
            ->assertJsonPath('competencies.0.score', 88);

        // Cross-department exam stays strictly 403
        $this->actingAs($dean, 'api')->postJson("/api/proctor/students/{$student->id}/release", [
            'cycle_id' => $cycle->id, 'exam_id' => $outScopeExam->id,
        ])->assertForbidden();

        // EDP STILL cannot validate or release even with expanded oversight enabled
        $this->actingAs($edp, 'api')->postJson("/api/submissions/{$sub->id}/confirm-score", [])->assertForbidden();
        $this->actingAs($edp, 'api')->postJson("/api/proctor/students/{$student->id}/release", [
            'cycle_id' => $cycle->id, 'exam_id' => $inScopeExam->id,
        ])->assertForbidden();
    }

    public function test_role_normalization_session_security_audit_immutability_and_cross_unit_isolation(): void
    {
        $ccis = Department::create(['code' => 'CCIS-N', 'name' => 'CCIS', 'is_active' => true]);
        $cba = Department::create(['code' => 'CBA-N', 'name' => 'CBA', 'is_active' => true]);
        $bsit = Program::create(['department_id' => $ccis->id, 'code' => 'BSIT-N', 'name' => 'BSIT', 'is_active' => true]);
        $bsba = Program::create(['department_id' => $cba->id, 'code' => 'BSBA-N', 'name' => 'BSBA', 'is_active' => true]);

        $edp = User::create(['name' => 'EDP N', 'email' => 'edp.n@example.test', 'password' => Hash::make('Password123!'), 'role' => 'edp']);
        $deanCcis = User::create(['name' => 'Dean N', 'email' => 'dean.n@example.test', 'password' => Hash::make('Password123!'), 'role' => 'dean', 'department_id' => $ccis->id]);
        $deanCba = User::create(['name' => 'Dean CBA', 'email' => 'deancba.n@example.test', 'password' => Hash::make('Password123!'), 'role' => 'dean', 'department_id' => $cba->id]);
        $faculty = User::create(['name' => 'Legacy Faculty', 'email' => 'fac.n@example.test', 'password' => Hash::make('Password123!'), 'role' => 'faculty']);
        $student = User::create(['name' => 'Student N', 'email' => 'stud.n@example.test', 'student_id' => 'FIX-NORM-01', 'password' => Hash::make('Password123!'), 'role' => 'student', 'department_id' => $ccis->id, 'program_id' => $bsit->id]);

        $cycle = RevalidaCycle::create(['school_year_label' => 'SY-NORM-1', 'status' => 'active', 'is_active' => true]);

        // 1. Staff GET /my-cycles NEVER auto-enrolls staff as students; student GET /my-cycles performs zero writes
        foreach ([$edp, $deanCcis, $faculty, $student] as $actor) {
            $this->actingAs($actor, 'api')->getJson('/api/revalida-cycles/my-cycles')->assertOk();
        }
        $this->assertDatabaseCount('student_revalida_assignments', 0);

        // 2. EDP can manage revalida cycles and monitor active sessions
        $this->actingAs($edp, 'api')->postJson('/api/revalida-cycles', ['school_year_label' => 'SY-NORM-2'])->assertCreated();
        $this->actingAs($edp, 'api')->getJson('/api/assessment-sessions/active')->assertOk();

        // 3. Bulk CSV import preserves edp, dean, and program_chair roles
        $csv = implode("\n", [
            'student_id,name,email,role,password',
            ',CSV EDP,csv.edp@example.test,edp,StrongPass123!',
            ',CSV Dean,csv.dean@example.test,dean,StrongPass123!',
            ',CSV Chair,csv.chair@example.test,program_chair,StrongPass123!',
        ]);
        $this->actingAs($edp, 'api')->post('/api/admin/users/bulk-import', [
            'file' => UploadedFile::fake()->createWithContent('roles.csv', $csv),
        ])->assertOk()->assertJsonPath('created', 3);
        $this->assertDatabaseHas('users', ['email' => 'csv.edp@example.test', 'role' => 'edp']);
        $this->assertDatabaseHas('users', ['email' => 'csv.dean@example.test', 'role' => 'dean']);
        $this->assertDatabaseHas('users', ['email' => 'csv.chair@example.test', 'role' => 'program_chair']);

        // 4. Cross-unit isolation on lookup & studentHistory (even with 0 submissions)
        $room = Room::create(['name' => 'Fixture Lab N', 'capacity' => 20]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id, 'department_id' => $ccis->id, 'program_id' => $bsit->id,
            'name' => 'CCIS Exam', 'code' => 'FIX-CCIS-N', 'status' => 'active',
        ]);
        RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'student_user_id' => $student->id, 'exam_id' => $exam->id, 'room_id' => $room->id,
        ]);

        // Unassigned faculty/proctor & cross-dept CBA Dean are blocked from lookup and history
        $this->actingAs($faculty, 'api')->getJson("/api/admin/room-assignments/lookup/{$student->student_id}")->assertForbidden();
        $this->actingAs($deanCba, 'api')->getJson("/api/admin/room-assignments/lookup/{$student->student_id}")->assertForbidden();
        $this->actingAs($deanCba, 'api')->getJson("/api/analytics/student/{$student->id}/history")->assertForbidden();

        // In-scope CCIS Dean and EDP succeed even with 0 submissions
        $this->actingAs($deanCcis, 'api')->getJson("/api/admin/room-assignments/lookup/{$student->student_id}")->assertOk();
        $this->actingAs($deanCcis, 'api')->getJson("/api/analytics/student/{$student->id}/history")->assertOk()->assertExactJson([]);
        $this->actingAs($edp, 'api')->getJson("/api/analytics/student/{$student->id}/history")->assertOk()->assertExactJson([]);

        // 5. Active assessment session token enforcement on complete() and unassigned exam start()
        $otherExam = Exam::create(['revalida_cycle_id' => $cycle->id, 'name' => 'Unassigned Exam', 'code' => 'FIX-UNASS-N', 'status' => 'active']);
        $this->actingAs($student, 'api')->postJson('/api/assessment-sessions/start', ['exam_id' => $otherExam->id])->assertForbidden();
        $sessionToken = $this->actingAs($student, 'api')->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id])
            ->assertCreated()->json('session.session_token');
        $this->actingAs($student, 'api')->postJson('/api/assessment-sessions/complete')->assertForbidden();
        $this->actingAs($student, 'api')->withHeader('X-Assessment-Session-Token', $sessionToken)
            ->postJson('/api/assessment-sessions/complete')->assertOk();

        // 6. AuditLog password redaction, deleted-exam scope persistence, and strict immutability
        $this->actingAs($edp, 'api')->putJson("/api/admin/users/{$student->id}", [
            'password' => 'RotatedSecret999!',
        ])->assertOk();
        $updateAudit = AuditLog::where('action', 'update_user')->where('resource_id', $student->id)->latest('id')->firstOrFail();
        $this->assertArrayNotHasKey('password', $updateAudit->new_values ?? []);
        $this->assertStringNotContainsString('RotatedSecret999!', json_encode($updateAudit->toArray()));

        // Delete CCIS exam -> CCIS Dean still sees delete_exam audit log, CBA Dean does NOT
        $this->actingAs($edp, 'api')->deleteJson("/api/exams/{$exam->id}")->assertOk();
        $this->actingAs($deanCcis, 'api')->getJson('/api/admin/audit-logs?action=delete_exam')
            ->assertOk()
            ->assertJsonPath('total', 1);
        $this->actingAs($deanCba, 'api')->getJson('/api/admin/audit-logs?action=delete_exam')
            ->assertOk()
            ->assertJsonPath('total', 0);

        // AuditLog immutability: both model update/delete and query-builder update/delete throw LogicException
        $log = AuditLog::firstOrFail();
        $thrownModelUpdate = false;
        try {
            $log->update(['remark' => 'Tampered']);
        } catch (LogicException) {
            $thrownModelUpdate = true;
        }
        $this->assertTrue($thrownModelUpdate, 'AuditLog instance update must throw LogicException');

        $thrownBuilderDelete = false;
        try {
            AuditLog::whereKey($log->id)->delete();
        } catch (LogicException) {
            $thrownBuilderDelete = true;
        }
        $this->assertTrue($thrownBuilderDelete, 'AuditLog query-builder delete must throw LogicException');
    }

    public function test_websocket_submission_channel_authorization_enforces_scoping(): void
    {
        $ccis = Department::create(['code' => 'CCIS-WS', 'name' => 'CCIS', 'is_active' => true]);
        $cba = Department::create(['code' => 'CBA-WS', 'name' => 'CBA', 'is_active' => true]);

        $student = User::create(['name' => 'WS Student', 'email' => 'ws.s@example.test', 'student_id' => 'FIX-WS-1', 'password' => Hash::make('Password123!'), 'role' => 'student']);
        $otherStudent = User::create(['name' => 'WS Other', 'email' => 'ws.o@example.test', 'student_id' => 'FIX-WS-2', 'password' => Hash::make('Password123!'), 'role' => 'student']);
        $assignedProctor = User::create(['name' => 'WS Assigned P', 'email' => 'ws.p1@example.test', 'password' => Hash::make('Password123!'), 'role' => 'proctor']);
        $unassignedProctor = User::create(['name' => 'WS Unassigned P', 'email' => 'ws.p2@example.test', 'password' => Hash::make('Password123!'), 'role' => 'proctor']);
        $ccisDean = User::create(['name' => 'WS CCIS Dean', 'email' => 'ws.d1@example.test', 'password' => Hash::make('Password123!'), 'role' => 'dean', 'department_id' => $ccis->id]);
        $cbaDean = User::create(['name' => 'WS CBA Dean', 'email' => 'ws.d2@example.test', 'password' => Hash::make('Password123!'), 'role' => 'dean', 'department_id' => $cba->id]);
        $edp = User::create(['name' => 'WS EDP', 'email' => 'ws.edp@example.test', 'password' => Hash::make('Password123!'), 'role' => 'edp']);

        $room = Room::create(['name' => 'WS Lab', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'WS Exam', 'code' => 'FIX-WS-E1', 'status' => 'active', 'department_id' => $ccis->id]);
        RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'student_user_id' => $student->id, 'proctor_user_id' => $assignedProctor->id,
            'exam_id' => $exam->id, 'room_id' => $room->id,
        ]);
        $submission = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id,
            'skill_area' => 'word', 'status' => 'queued', 'submitted_at' => now(),
        ]);

        // Load channels.php callbacks and verify exact broadcast channel authorization
        require base_path('routes/channels.php');
        $channels = app('Illuminate\Contracts\Broadcasting\Factory')->connection()->getChannels();
        $callback = $channels['submissions.{submissionId}'] ?? null;
        $this->assertNotNull($callback, 'submissions.{submissionId} channel must be registered');

        $this->assertTrue((bool) $callback($student, $submission->id));
        $this->assertTrue((bool) $callback($assignedProctor, $submission->id));
        $this->assertTrue((bool) $callback($ccisDean, $submission->id));
        $this->assertTrue((bool) $callback($edp, $submission->id));

        $this->assertFalse((bool) $callback($otherStudent, $submission->id));
        $this->assertFalse((bool) $callback($unassignedProctor, $submission->id));
        $this->assertFalse((bool) $callback($cbaDean, $submission->id));
    }
}
