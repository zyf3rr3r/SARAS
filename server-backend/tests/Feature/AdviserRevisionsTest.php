<?php

namespace Tests\Feature;

use App\Models\ActiveAssessmentSession;
use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\FinalScore;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdviserRevisionsTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(string $role, string $email = ''): User
    {
        $uid = uniqid();
        return User::create([
            'name'     => ucfirst($role) . " User {$uid}",
            'email'    => $email !== '' ? $email : "user_{$uid}_{$role}@smccnasipit.edu.ph",
            'password' => 'secret123',
            'role'     => $role,
        ]);
    }

    public function test_single_active_assessment_session_enforcement(): void
    {
        $student = $this->createUser('student');
        $cycle = RevalidaCycle::firstOrCreate(['school_year_label' => 'SY 2026–2027'], ['status' => 'active', 'is_active' => true]);
        $room = Room::firstOrCreate(['name' => 'Lab 300'], ['capacity' => 40]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name'              => 'Revalida 2026',
            'code'              => 'REV-TEST-01',
            'status'            => 'active',
        ]);
        RoomAssignment::create([
            'student_id'      => 'STUDENT-01',
            'student_name'    => $student->name,
            'student_user_id' => $student->id,
            'exam_id'         => $exam->id,
            'room_id'         => $room->id,
        ]);
        // 1. Start initial active session
        $res1 = $this->actingAs($student, 'api')->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id]);
        $res1->assertStatus(201);
        $res1->assertJsonPath('is_new_session', true);
        $sessionToken = $res1->json('session.session_token');
        $this->assertNotEmpty($sessionToken);

        // 2. Refresh or continue with SAME session token -> allowed
        $res2 = $this->actingAs($student, 'api')
            ->withHeader('X-Assessment-Session-Token', $sessionToken)
            ->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id]);
        $res2->assertStatus(200);
        $res2->assertJsonPath('is_new_session', false);

        // 3. Second device attempts access with DIFFERENT/MISSING token -> BLOCKED (409 Conflict)
        $res3 = $this->actingAs($student, 'api')
            ->withHeader('X-Assessment-Session-Token', 'different-device-token')
            ->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id]);
        $res3->assertStatus(409);
        $res3->assertJsonPath('error', 'Active Revalida Session Detected');

        // Verify original session is STILL ACTIVE (Rule 5.3)
        $activeSession = ActiveAssessmentSession::where('student_id', $student->id)->where('status', 'ACTIVE')->first();
        $this->assertNotNull($activeSession);
        $this->assertEquals($sessionToken, $activeSession->session_token);
    }

    public function test_proctor_can_reset_active_session_without_data_loss(): void
    {
        $student = $this->createUser('student');
        $proctor = $this->createUser('proctor');
        $cycle = RevalidaCycle::firstOrCreate(['school_year_label' => 'SY 2026–2027'], ['status' => 'active', 'is_active' => true]);
        $room = Room::firstOrCreate(['name' => 'Lab 301'], ['capacity' => 40]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name'              => 'Revalida 2026',
            'code'              => 'REV-TEST-02',
            'status'            => 'active',
        ]);

        RoomAssignment::create([
            'student_id'      => 'STUDENT-02',
            'student_name'    => $student->name,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'exam_id'         => $exam->id,
            'room_id'         => $room->id,
            'section'         => 'BSIT 4-B',
        ]);

        // Student starts session
        $resStart = $this->actingAs($student, 'api')->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id]);
        $resStart->assertStatus(201);
        $sessionId = $resStart->json('session.id');

        // Proctor resets session (e.g. computer crashed)
        $resReset = $this->actingAs($proctor, 'api')->postJson(
            "/api/assessment-sessions/{$sessionId}/reset",
            ['reason' => 'Workstation power interruption recovery']
        );
        $resReset->assertStatus(200);

        // Verify status is RESET_BY_PROCTOR
        $session = ActiveAssessmentSession::find($sessionId);
        $this->assertEquals('RESET_BY_PROCTOR', $session->status);
        $this->assertNotNull($session->ended_at);

        // Student can now start a new authorized session
        $resNew = $this->actingAs($student, 'api')->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id]);
        $resNew->assertStatus(201);
        $this->assertNotEquals($sessionId, $resNew->json('session.id'));
    }

    public function test_student_school_year_authorization_check(): void
    {
        $student = $this->createUser('student');
        $sy2026 = RevalidaCycle::firstOrCreate(['school_year_label' => 'SY 2026–2027'], ['status' => 'active', 'is_active' => true]);
        $sy2024 = RevalidaCycle::firstOrCreate(['school_year_label' => 'SY 2024–2025'], ['status' => 'archived', 'is_active' => false]);

        StudentRevalidaAssignment::create([
            'student_id'        => $student->id,
            'revalida_cycle_id' => $sy2026->id,
            'status'            => 'assigned',
        ]);

        // Assigned cycle: authorized
        $resOk = $this->actingAs($student, 'api')->getJson("/api/revalida-cycles/student/check-access?cycle_id={$sy2026->id}");
        $resOk->assertStatus(200);
        $resOk->assertJsonPath('authorized', true);

        // Unassigned cycle: denied with exact message
        $resDenied = $this->actingAs($student, 'api')->getJson("/api/revalida-cycles/student/check-access?cycle_id={$sy2024->id}");
        $resDenied->assertStatus(403);
        $resDenied->assertJsonPath('authorized', false);
        $resDenied->assertJsonPath('message', 'You are not assigned to the selected Revalida School Year. Please choose your assigned School Year or contact your Proctor/Administrator.');
    }

    public function test_individual_result_pdf_release_gating(): void
    {
        $student = $this->createUser('student');
        $proctor = $this->createUser('proctor');
        $otherStudent = $this->createUser('student');

        $cycle = RevalidaCycle::firstOrCreate(['school_year_label' => 'SY 2026–2027'], ['status' => 'active', 'is_active' => true]);
        $room = Room::firstOrCreate(['name' => 'Lab 302'], ['capacity' => 40]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name'              => 'Revalida 2026',
            'code'              => 'REV-TEST-04',
            'status'            => 'active',
        ]);
        ExamSkill::create([
            'exam_id' => $exam->id,
            'skill_type' => 'word',
            'task_description' => 'Word Processing task',
            'enabled' => true,
        ]);
        $rubric = \App\Models\Rubric::create([
            'exam_id'     => $exam->id,
            'created_by'  => $proctor->id,
            'name'        => 'Word Processing Rubric',
            'status'      => 'approved',
            'approved_by' => $proctor->id,
            'approved_at' => now(),
        ]);
        \App\Models\RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'word',
            'criterion_code' => 'DOC-01',
            'criteria'       => 'Document Formatting',
            'description'    => 'Applies margins and styles',
            'max_points'     => 100.0,
            'eval_type'      => 'ai',
        ]);

        StudentRevalidaAssignment::create([
            'student_id'        => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status'            => 'assigned',
        ]);

        RoomAssignment::create([
            'student_id'      => 'STUDENT-04',
            'student_name'    => $student->name,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'exam_id'         => $exam->id,
            'room_id'         => $room->id,
            'section'         => 'BSIT 4-A',
        ]);

        $sub = Submission::create([
            'student_id' => $student->id,
            'exam_id'    => $exam->id,
            'skill_area' => 'word',
            'status'     => 'graded',
        ]);
        \App\Models\SubmissionFile::create([
            'submission_id' => $sub->id,
            'file_type'     => 'docx',
            'file_path'     => 'submissions/test.docx',
            'original_name' => 'test.docx',
            'file_size'     => 1024,
        ]);
        \App\Models\AiAssessment::create([
            'submission_id' => $sub->id,
            'model_used'    => 'qwen2.5-coder:7b',
            'score'         => 88.0,
            'feedback'      => 'Formatted well.',
            'raw_response'  => ['criteria_scores' => [['criterion' => 'Document Formatting', 'points' => 88.0, 'max' => 100.0]]],
            'assessed_at'   => now(),
        ]);

        $finalScore = FinalScore::create([
            'submission_id' => $sub->id,
            'ai_score'      => 88.0,
            'proctor_score' => 88.0,
            'final_score'   => 88.0,
            'status'        => 'confirmed',
            'reviewed_by'   => $proctor->id,
            'confirmed_at'  => now(),
            'is_released'   => false, // UNRELEASED
        ]);

        $scope = http_build_query(['cycle_id' => $cycle->id, 'exam_id' => $exam->id]);

        // Student tries to download UNRELEASED result PDF -> 403 Forbidden
        $resUnreleased = $this->actingAs($student, 'api')->getJson("/api/results/student/{$student->id}/pdf?{$scope}");
        $resUnreleased->assertStatus(403);
        $resUnreleased->assertJsonPath('error', 'Official Result Unavailable');

        // Student tries to download ANOTHER student's PDF -> 403 Forbidden
        $resOther = $this->actingAs($student, 'api')->getJson("/api/results/student/{$otherStudent->id}/pdf?{$scope}");
        $resOther->assertStatus(403);

        // Proctor releases student result
        $resRelease = $this->actingAs($proctor, 'api')->postConfirmedRelease("/api/proctor/students/{$student->id}/release", [
            'cycle_id' => $cycle->id,
            'exam_id' => $exam->id,
        ]);
        $resRelease->assertStatus(200);

        // Student now downloads own released result PDF -> 200 OK
        $resReleased = $this->actingAs($student, 'api')->get("/api/results/student/{$student->id}/pdf?{$scope}");
        $resReleased->assertStatus(200);
        $this->assertEquals('application/pdf', $resReleased->headers->get('content-type'));

        // Proctor downloads permitted student PDF -> 200 OK
        $resProctor = $this->actingAs($proctor, 'api')->get("/api/results/student/{$student->id}/pdf?{$scope}");
        $resProctor->assertStatus(200);
        $this->assertEquals('application/pdf', $resProctor->headers->get('content-type'));
    }

    public function test_admin_can_create_update_and_manage_revalida_school_years(): void
    {
        $admin = $this->createUser('admin');
        $proctor = $this->createUser('proctor');

        // 1. Proctor cannot create cycle (403)
        $proctorRes = $this->actingAs($proctor, 'api')->postJson('/api/revalida-cycles', [
            'school_year_label' => 'SY 2028-2029',
        ]);
        $proctorRes->assertStatus(403);

        // 2. Admin creates new cycle
        $adminRes = $this->actingAs($admin, 'api')->postJson('/api/revalida-cycles', [
            'school_year_label' => 'SY 2027-2028',
            'start_date'        => '2027-08-01',
            'end_date'          => '2028-05-31',
            'is_active'         => true,
            'description'       => 'Next academic year Revalida cohort.',
        ]);
        $adminRes->assertStatus(201);
        $adminRes->assertJsonPath('school_year_label', 'SY 2027-2028');
        $cycleId = $adminRes->json('id');

        // Verify it is active
        $this->assertTrue(RevalidaCycle::find($cycleId)->is_active);

        // 3. Admin cannot delete active cycle (422)
        $delActiveRes = $this->actingAs($admin, 'api')->deleteJson("/api/revalida-cycles/{$cycleId}");
        $delActiveRes->assertStatus(422);

        // 4. Admin updates cycle to inactive
        $updateRes = $this->actingAs($admin, 'api')->putJson("/api/revalida-cycles/{$cycleId}", [
            'is_active' => false,
            'status'    => 'archived',
        ]);
        $updateRes->assertStatus(200);
        $this->assertFalse(RevalidaCycle::find($cycleId)->is_active);

        // 5. Admin can delete inactive cycle
        $delRes = $this->actingAs($admin, 'api')->deleteJson("/api/revalida-cycles/{$cycleId}");
        $delRes->assertStatus(200);
        $this->assertNull(RevalidaCycle::find($cycleId));
    }
}
