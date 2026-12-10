<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Exam;
use App\Models\Program;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\User;
use App\Models\UserAccessScope;
use App\Services\EvaluationOrchestratorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExamRubricApprovalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.enable_web_dev' => true]);
    }

    public function test_new_year_four_exam_requires_assigned_proctor_rubric_approval_before_activation(): void
    {
        $admin = User::create([
            'name' => 'EDP Admin',
            'email' => 'rubric-admin@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'admin',
        ]);
        $assignedProctor = User::create([
            'name' => 'Assigned Proctor',
            'email' => 'assigned-proctor@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'proctor',
        ]);
        $unassignedProctor = User::create([
            'name' => 'Unassigned Proctor',
            'email' => 'unassigned-proctor@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'proctor',
        ]);

        $this->actingAs($admin, 'api');
        $response = $this->postJson('/api/exams', [
            'name' => 'Year 4 Web Practical',
            'code' => 'WEB-RUBRIC-TEST',
            'year_level' => '4th Year',
            'status' => 'active',
        ])->assertCreated()->assertJsonPath('status', 'draft');

        $examId = $response->json('id');
        $exam = Exam::with('skills', 'rubrics.criteria')->findOrFail($examId);
        $this->assertEqualsCanonicalizing(['spreadsheet', 'web_development'], $exam->skills->pluck('skill_type')->all());

        $rubric = $exam->rubrics->first();
        $this->assertSame('draft', $rubric->status);
        $this->assertCount(5, $rubric->criteria->where('skill_type', 'web_development'));
        $this->assertCount(3, $rubric->criteria->where('skill_type', 'spreadsheet'));

        $webSubmission = new Submission(['exam_id' => $examId, 'skill_area' => 'web_development']);
        $this->assertCount(0, app(EvaluationOrchestratorService::class)->getRubricCriteria($webSubmission));

        // Activation blocked before rubric approval
        $this->postJson("/api/exams/{$examId}/activate")
            ->assertStatus(422)
            ->assertJsonPath('missing_skills.0', 'spreadsheet');

        // EDP/Admin cannot independently approve academic rubrics
        $this->postJson("/api/rubrics/{$rubric->id}/approve")->assertForbidden();

        // Unassigned Proctor cannot approve
        $this->actingAs($unassignedProctor, 'api')
            ->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertForbidden();

        // Assign Proctor to the draft exam (no room_id required yet -> prevents activation deadlock)
        RoomAssignment::create([
            'exam_id'         => $examId,
            'proctor_user_id' => $assignedProctor->id,
            'student_id'      => 'PRE-ASSIGN-01',
            'student_name'    => 'Draft Exam Candidate',
        ]);

        // Assigned Proctor approves the rubric -> recorded in AuditLog
        $this->actingAs($assignedProctor, 'api')
            ->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertOk()
            ->assertJsonPath('status', 'approved');

        $this->assertDatabaseHas('audit_logs', [
            'user_id'       => $assignedProctor->id,
            'action'        => 'rubric_approved',
            'resource_type' => 'Rubric',
            'resource_id'   => $rubric->id,
        ]);

        $this->assertCount(5, app(EvaluationOrchestratorService::class)->getRubricCriteria($webSubmission));

        // EDP/Admin can now activate the exam
        $this->actingAs($admin, 'api')
            ->postJson("/api/exams/{$examId}/activate")
            ->assertOk()
            ->assertJsonPath('exam.status', 'active');
    }

    public function test_dean_rubric_approval_is_disabled_by_default_and_strictly_scoped_when_authorized(): void
    {
        $ccis = Department::create(['code' => 'CCIS', 'name' => 'College of Computing', 'is_active' => true]);
        $cba = Department::create(['code' => 'CBA', 'name' => 'College of Business', 'is_active' => true]);
        $bsit = Program::create(['department_id' => $ccis->id, 'code' => 'BSIT', 'name' => 'BS IT', 'is_active' => true]);
        $bscs = Program::create(['department_id' => $ccis->id, 'code' => 'BSCS', 'name' => 'BS CS', 'is_active' => true]);
        $bsba = Program::create(['department_id' => $cba->id, 'code' => 'BSBA', 'name' => 'BS BA', 'is_active' => true]);

        $admin = User::create([
            'name' => 'Admin', 'email' => 'scope-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $chairBsit = User::create([
            'name' => 'BSIT Chair', 'email' => 'chair-bsit@saras.test', 'password' => bcrypt('password123'),
            'role' => 'program_chair', 'department_id' => $ccis->id, 'program_id' => $bsit->id,
        ]);

        $this->actingAs($admin, 'api');
        $bsitExamId = $this->postJson('/api/exams', [
            'name' => 'BSIT Practical', 'code' => 'BSIT-RUB-1', 'year_level' => '4th Year',
            'department_id' => $ccis->id, 'program_id' => $bsit->id,
        ])->assertCreated()->json('id');
        $bscsExamId = $this->postJson('/api/exams', [
            'name' => 'BSCS Practical', 'code' => 'BSCS-RUB-1', 'year_level' => '4th Year',
            'department_id' => $ccis->id, 'program_id' => $bscs->id,
        ])->assertCreated()->json('id');
        $bsbaExamId = $this->postJson('/api/exams', [
            'name' => 'BSBA Practical', 'code' => 'BSBA-RUB-1', 'year_level' => '4th Year',
            'department_id' => $cba->id, 'program_id' => $bsba->id,
        ])->assertCreated()->json('id');

        $bsitRubric = Rubric::where('exam_id', $bsitExamId)->firstOrFail();
        $bscsRubric = Rubric::where('exam_id', $bscsExamId)->firstOrFail();
        $bsbaRubric = Rubric::where('exam_id', $bsbaExamId)->firstOrFail();

        // By default, Program Chair is read-only and gets 403 on approval
        $this->actingAs($chairBsit, 'api')
            ->postJson("/api/rubrics/{$bsitRubric->id}/approve")
            ->assertForbidden();

        // Grant explicit granular `can_approve_rubrics` scoped strictly to CCIS + BSIT
        UserAccessScope::create([
            'user_id'             => $chairBsit->id,
            'department_id'       => $ccis->id,
            'program_id'          => $bsit->id,
            'scope_role'          => 'oversight',
            'can_approve_rubrics' => true,
        ]);

        // Institutional activation lock is FALSE by default: individual scope flags alone cannot bypass it
        $this->actingAs($chairBsit, 'api')
            ->postJson("/api/rubrics/{$bsitRubric->id}/approve")
            ->assertForbidden();

        // Enable centralized institutional activation for synthetic verification
        config(['saras.enable_expanded_oversight_authority' => true]);

        // Can approve BSIT rubric once institutionally activated and explicitly scoped
        $this->actingAs($chairBsit, 'api')
            ->postJson("/api/rubrics/{$bsitRubric->id}/approve")
            ->assertOk()
            ->assertJsonPath('status', 'approved');

        // Cannot escalate to sibling program (BSCS in same CCIS department) or other department (BSBA in CBA)
        $this->actingAs($chairBsit, 'api')
            ->postJson("/api/rubrics/{$bscsRubric->id}/approve")
            ->assertForbidden();
        $this->actingAs($chairBsit, 'api')
            ->postJson("/api/rubrics/{$bsbaRubric->id}/approve")
            ->assertForbidden();

        // Still cannot edit rubric criteria because `can_edit_rubrics` was not granted (granular separation)
        $this->actingAs($chairBsit, 'api')
            ->putJson("/api/rubrics/{$bsitRubric->id}", ['name' => 'Unauthorized Rename'])
            ->assertForbidden();
    }

    public function test_edit_forks_approved_rubric_and_unbalanced_draft_cannot_be_approved(): void
    {
        $admin = User::create([
            'name' => 'Admin', 'email' => 'rubric-editor-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $proctor = User::create([
            'name' => 'Rubric Proctor', 'email' => 'rubric-editor-proctor@saras.test', 'password' => bcrypt('password123'), 'role' => 'proctor',
        ]);

        $examId = $this->actingAs($admin, 'api')->postJson('/api/exams', [
            'name' => 'Year 4 Review', 'code' => 'WEB-RUBRIC-EDIT', 'year_level' => '4th Year',
        ])->assertCreated()->json('id');
        RoomAssignment::create([
            'exam_id' => $examId, 'proctor_user_id' => $proctor->id, 'student_id' => 'PRE-02', 'student_name' => 'Candidate',
        ]);
        $rubric = Rubric::with('criteria')->where('exam_id', $examId)->firstOrFail();

        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/approve")->assertOk();
        $criteria = $rubric->criteria->map(fn ($criterion) => [
            'skill_type' => $criterion->skill_type,
            'eval_type' => $criterion->eval_type,
            'criteria' => $criterion->criteria,
            'rule_config' => $criterion->rule_config,
            'weight' => $criterion->weight,
            'max_points' => $criterion->max_points,
        ])->all();
        $criteria[0]['weight'] = 10;

        $draftId = $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])
            ->assertOk()->assertJsonPath('status', 'draft')->json('id');
        $this->assertNotSame($rubric->id, $draftId);
        $this->assertSame('approved', $rubric->fresh()->status);
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$draftId}/approve")->assertStatus(422);
        $this->actingAs($admin, 'api')->postJson("/api/exams/{$examId}/activate")->assertOk();
    }

    public function test_invalid_web_request_tests_cannot_be_approved(): void
    {
        $admin = User::create([
            'name' => 'Runtime Admin', 'email' => 'runtime-rubric-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $proctor = User::create([
            'name' => 'Runtime Proctor', 'email' => 'runtime-rubric-proctor@saras.test', 'password' => bcrypt('password123'), 'role' => 'proctor',
        ]);

        $examId = $this->actingAs($admin, 'api')->postJson('/api/exams', [
            'name' => 'Year 4 Runtime Review', 'code' => 'WEB-RUNTIME-REVIEW', 'year_level' => '4th Year',
        ])->assertCreated()->json('id');
        RoomAssignment::create([
            'exam_id' => $examId, 'proctor_user_id' => $proctor->id, 'student_id' => 'PRE-03', 'student_name' => 'Candidate',
        ]);
        $rubric = Rubric::with('criteria')->where('exam_id', $examId)->firstOrFail();
        $criteria = $rubric->criteria->map(fn ($criterion) => [
            'skill_type' => $criterion->skill_type,
            'eval_type' => $criterion->eval_type,
            'criteria' => $criterion->criteria,
            'rule_config' => $criterion->rule_config,
            'weight' => $criterion->weight,
            'max_points' => $criterion->max_points,
        ])->all();
        foreach ($criteria as &$criterion) {
            if (($criterion['rule_config']['check'] ?? null) === 'backend_processing') {
                $criterion['rule_config']['runtime_tests'] = [[
                    'entry_file' => '../private.php',
                    'expected_output_contains' => 'Saved',
                ]];
            }
        }
        unset($criterion);

        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])->assertOk();
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertStatus(422)
            ->assertJsonPath('message', 'Each PHP request test needs a submitted .php entry file name.');

        foreach ($criteria as &$criterion) {
            if (($criterion['rule_config']['check'] ?? null) === 'backend_processing') {
                $criterion['rule_config']['runtime_tests'][0]['entry_file'] = 'save.php';
                $criterion['rule_config']['expected_status'] = 'MET';
            }
        }
        unset($criterion);
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])->assertOk();
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertStatus(422)
            ->assertJsonPath('message', 'Assessment scores must come from verified evidence or Proctor review.');
    }

    public function test_roomless_proctor_cannot_access_active_exam_rubric_and_lifecycle_and_submission_versions_are_protected(): void
    {
        $admin = User::create([
            'name' => 'Lifecycle Admin', 'email' => 'lifecycle-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $proctor = User::create([
            'name' => 'Lifecycle Proctor', 'email' => 'lifecycle-proctor@saras.test', 'password' => bcrypt('password123'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Lifecycle Student', 'email' => 'lifecycle-student@saras.test', 'password' => bcrypt('password123'), 'role' => 'student',
        ]);

        // Create a draft exam and assign the proctor without a room yet
        $examId = $this->actingAs($admin, 'api')->postJson('/api/exams', [
            'name' => 'Lifecycle Practical', 'code' => 'LIFE-RUB-1', 'year_level' => '4th Year',
        ])->assertCreated()->json('id');

        $assignment = RoomAssignment::create([
            'exam_id' => $examId, 'proctor_user_id' => $proctor->id, 'student_user_id' => $student->id,
            'student_id' => 'LIFE-01', 'student_name' => 'Lifecycle Student', 'room_id' => null,
        ]);
        $rubric = Rubric::with('criteria')->where('exam_id', $examId)->firstOrFail();

        // While draft, roomless proctor CAN view and approve rubric, but CANNOT read /api/exams/{id}
        $this->actingAs($proctor, 'api')->getJson("/api/rubrics/{$rubric->id}")->assertOk();
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/approve")->assertOk();
        $this->actingAs($proctor, 'api')->getJson("/api/exams/{$examId}")->assertForbidden();

        // Activate exam while assignment still has room_id = null
        $this->actingAs($admin, 'api')->postJson("/api/exams/{$examId}/activate")->assertOk();

        // On an active exam, roomless assignment grants ZERO access to exam or rubric mutations
        $this->actingAs($proctor, 'api')->getJson("/api/exams/{$examId}")->assertForbidden();
        $this->actingAs($proctor, 'api')->getJson("/api/rubrics/{$rubric->id}")->assertForbidden();
        $this->actingAs($proctor, 'api')->putJson("/api/rubrics/{$rubric->id}", ['name' => 'Blocked'])->assertForbidden();

        // Finalize room assignment so proctor has legitimate active-exam access
        $room = \App\Models\Room::create(['name' => 'Lab B', 'capacity' => 25]);
        $assignment->update(['room_id' => $room->id]);

        // Attach a student submission to this approved rubric version
        Submission::create([
            'student_id' => $student->id, 'exam_id' => $examId, 'rubric_id' => $rubric->id,
            'skill_area' => 'spreadsheet', 'status' => 'submitted', 'submitted_at' => now(),
        ]);

        // Submission-linked rubric cannot be deleted
        $this->actingAs($proctor, 'api')->deleteJson("/api/rubrics/{$rubric->id}")->assertStatus(422);

        // bulkCriteria forks a new draft version while keeping original submission-linked rubric intact
        $criteria = $rubric->criteria->map(fn ($c) => [
            'skill_type' => $c->skill_type, 'eval_type' => $c->eval_type, 'criteria' => $c->criteria,
            'rule_config' => $c->rule_config, 'weight' => $c->weight, 'max_points' => $c->max_points,
        ])->all();
        $forked = $this->actingAs($proctor, 'api')
            ->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])
            ->assertOk()
            ->json();
        $this->assertNotSame($rubric->id, $forked['id']);
        $this->assertSame('approved', $rubric->fresh()->status);

        // Closing the exam freezes all rubric mutations and approvals
        Exam::whereKey($examId)->update(['status' => 'closed']);
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$forked['id']}/approve")->assertStatus(422);
        $this->actingAs($proctor, 'api')->putJson("/api/rubrics/{$forked['id']}", ['name' => 'Post-close'])->assertStatus(422);
        $this->actingAs($proctor, 'api')->deleteJson("/api/rubrics/{$forked['id']}")->assertStatus(422);
    }
}
