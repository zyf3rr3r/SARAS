<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\FinalScore;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProctorRosterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    public function test_admin_can_assign_a_roster_and_duplicate_students_are_rejected(): void
    {
        $admin = $this->user('admin');
        $proctor = $this->user('proctor');
        $room = Room::create(['name' => 'Lab A', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Practical', 'code' => 'PRACTICAL-1', 'status' => 'active']);
        $first = RoomAssignment::create(['student_id' => 'S-100', 'student_name' => 'Student One', 'room_id' => $room->id]);
        $duplicate = RoomAssignment::create(['student_id' => 'S-100', 'student_name' => 'Student One duplicate', 'room_id' => $room->id]);

        $this->actingAs($admin, 'api')->postJson('/api/admin/proctor-rosters/bulk-assign', [
            'exam_id' => $exam->id,
            'room_id' => $room->id,
            'proctor_user_id' => $proctor->id,
            'assignment_ids' => [$first->id],
        ])->assertOk()->assertJsonPath('updated', 1);

        $this->assertDatabaseHas('room_assignments', [
            'id' => $first->id,
            'exam_id' => $exam->id,
            'room_id' => $room->id,
            'proctor_user_id' => $proctor->id,
        ]);

        $replacementProctor = $this->user('proctor', 'replacement@saras.test');
        $this->actingAs($admin, 'api')->postJson('/api/admin/proctor-rosters/bulk-assign', [
            'exam_id' => $exam->id,
            'room_id' => $room->id,
            'proctor_user_id' => $replacementProctor->id,
            'assignment_ids' => [$first->id],
        ])->assertOk();
        $this->assertDatabaseHas('room_assignments', ['id' => $first->id, 'proctor_user_id' => $replacementProctor->id]);

        $this->actingAs($admin, 'api')->postJson('/api/admin/proctor-rosters/bulk-assign', [
            'exam_id' => $exam->id,
            'room_id' => $room->id,
            'proctor_user_id' => null,
            'assignment_ids' => [$first->id],
        ])->assertOk();
        $this->assertDatabaseHas('room_assignments', ['id' => $first->id, 'proctor_user_id' => null]);

        $this->actingAs($admin, 'api')->postJson('/api/admin/proctor-rosters/bulk-assign', [
            'exam_id' => $exam->id,
            'room_id' => $room->id,
            'proctor_user_id' => $proctor->id,
            'assignment_ids' => [$duplicate->id],
        ])->assertStatus(422);
    }

    public function test_proctor_can_check_in_only_students_in_their_roster(): void
    {
        $proctor = $this->user('proctor');
        $otherProctor = $this->user('proctor', 'other-proctor@saras.test');
        $room = Room::create(['name' => 'Lab A', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Practical', 'code' => 'PRACTICAL-2', 'status' => 'active']);
        $assigned = RoomAssignment::create([
            'student_id' => 'S-200', 'student_name' => 'Assigned Student', 'room_id' => $room->id,
            'exam_id' => $exam->id, 'proctor_user_id' => $proctor->id,
            'program' => 'BSIT', 'year_level' => 4,
        ]);
        $outside = RoomAssignment::create([
            'student_id' => 'S-201', 'student_name' => 'Other Student', 'room_id' => $room->id,
            'exam_id' => $exam->id, 'proctor_user_id' => $otherProctor->id,
        ]);

        $this->actingAs($proctor, 'api')->getJson('/api/proctor/roster')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $assigned->id)
            ->assertJsonPath('0.program', 'BSIT')
            ->assertJsonPath('0.year_level', 4);
        config(['saras.enable_attendance' => true]);
        $this->postJson("/api/proctor/room-assignments/{$assigned->id}/check-in", ['attendance_status' => 'present'])
            ->assertOk()->assertJsonPath('attendance_status', 'present');
        $this->postJson("/api/proctor/room-assignments/{$outside->id}/check-in", ['attendance_status' => 'present'])
            ->assertForbidden();

        $admin = $this->user('admin', 'roster-admin@saras.test');
        $this->actingAs($admin, 'api')->getJson('/api/proctor/roster')
            ->assertOk()
            ->assertJsonCount(2);
        $this->postJson("/api/proctor/room-assignments/{$outside->id}/check-in", ['attendance_status' => 'present'])
            ->assertOk()->assertJsonPath('attendance_status', 'present');
    }

    public function test_admin_can_update_valid_academic_fields_and_invalid_values_are_rejected(): void
    {
        $admin = $this->user('admin');
        $assignment = RoomAssignment::create([
            'student_id' => 'S-ACADEMIC',
            'student_name' => 'Academic Student',
            'section' => 'BSIT 4-A',
        ]);

        $this->actingAs($admin, 'api')->putJson("/api/admin/room-assignments/{$assignment->id}", [
            'program' => 'BSIS',
            'year_level' => 3,
        ])->assertOk()->assertJsonPath('program', 'BSIS')->assertJsonPath('year_level', 3);

        $this->putJson("/api/admin/room-assignments/{$assignment->id}", [
            'program' => 'BSED',
            'year_level' => 5,
        ])->assertUnprocessable()->assertJsonValidationErrors(['program', 'year_level']);
    }

    public function test_student_can_see_their_assigned_proctor_for_the_selected_exam(): void
    {
        $student = $this->user('student', 'assigned-student@saras.test');
        $student->update(['student_id' => 'S-PROCTOR-1']);
        $proctor = $this->user('proctor', 'visible-proctor@saras.test');
        $room = Room::create(['name' => 'Lab B', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Practical', 'code' => 'PRACTICAL-PROCTOR', 'status' => 'active']);

        RoomAssignment::create([
            'student_id' => $student->student_id,
            'student_name' => $student->name,
            'student_user_id' => $student->id,
            'room_id' => $room->id,
            'exam_id' => $exam->id,
            'proctor_user_id' => $proctor->id,
        ]);

        $this->actingAs($student, 'api')
            ->getJson("/api/admin/room-assignments/lookup/{$student->student_id}?exam_id={$exam->id}")
            ->assertOk()
            ->assertJsonPath('room.name', 'Lab B')
            ->assertJsonPath('proctor.id', $proctor->id)
            ->assertJsonPath('proctor.name', $proctor->name)
            ->assertJsonMissingPath('proctor.email');
    }

    public function test_student_cannot_look_up_another_students_proctor(): void
    {
        $student = $this->user('student', 'scoped-student@saras.test');
        $student->update(['student_id' => 'S-PROCTOR-2']);

        $this->actingAs($student, 'api')
            ->getJson('/api/admin/room-assignments/lookup/ANOTHER-STUDENT')
            ->assertForbidden();
    }

    public function test_registration_links_the_student_account_to_the_exam_room_roster(): void
    {
        $room = Room::create(['name' => 'Lab A', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Practical', 'code' => 'PRACTICAL-3', 'status' => 'active']);
        $assignment = RoomAssignment::create([
            'student_id' => 'S-300', 'student_name' => 'Registering Student', 'room_id' => $room->id,
            'exam_id' => $exam->id,
        ]);

        $response = $this->postJson('/api/auth/register', [
            'student_id' => 'S-300',
            'name' => 'Registering Student',
            'email' => 's-300@saras.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertOk()->assertJsonPath('user.role', 'student');

        $this->assertDatabaseHas('room_assignments', [
            'id' => $assignment->id,
            'student_user_id' => $response->json('user.id'),
        ]);
    }

    public function test_admin_account_reconciliation_links_every_assignment_for_that_student_id(): void
    {
        $admin = $this->user('admin');
        $student = $this->user('student');
        $roomOne = Room::create(['name' => 'Lab A', 'capacity' => 20]);
        $roomTwo = Room::create(['name' => 'Lab B', 'capacity' => 20]);
        $first = RoomAssignment::create(['student_id' => 'S-350', 'student_name' => 'Student Three Fifty', 'room_id' => $roomOne->id]);
        $second = RoomAssignment::create(['student_id' => 'S-350', 'student_name' => 'Student Three Fifty', 'room_id' => $roomTwo->id]);

        $this->actingAs($admin, 'api')->putJson("/api/admin/room-assignments/{$first->id}", [
            'student_user_id' => $student->id,
        ])->assertOk();

        $this->assertDatabaseHas('room_assignments', ['id' => $first->id, 'student_user_id' => $student->id]);
        $this->assertDatabaseHas('room_assignments', ['id' => $second->id, 'student_user_id' => $student->id]);
        $this->assertDatabaseCount('audit_logs', 2);
    }

    public function test_admin_student_and_proctor_use_cases_work_as_one_roster_flow(): void
    {
        Storage::fake('local');

        // Admin places a student on a Proctor's roster for a specific exam and room.
        $admin = $this->user('admin');
        $proctor = $this->user('proctor');
        $room = Room::create(['name' => 'Lab C', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Integrated Practical', 'code' => 'FLOW-1', 'status' => 'active']);
        \App\Models\ExamSkill::create([
            'exam_id' => $exam->id,
            'skill_type' => 'programming',
            'task_description' => 'Write Python solution',
            'programming_language' => 'python',
            'enabled' => true,
        ]);
        $rubric = Rubric::create(['exam_id' => $exam->id, 'created_by' => $admin->id, 'name' => 'Rubric FLOW-1']);
        RubricCriterion::create([
            'rubric_id' => $rubric->id,
            'skill_type' => 'programming',
            'criterion_code' => 'P-01',
            'criteria' => 'Python implementation',
            'max_points' => 100.0,
            'eval_type' => 'deterministic',
        ]);
        $assignment = RoomAssignment::create([
            'student_id' => 'S-FLOW-1', 'student_name' => 'Integrated Student', 'room_id' => $room->id,
        ]);

        $this->actingAs($admin, 'api')->postJson('/api/admin/proctor-rosters/bulk-assign', [
            'exam_id' => $exam->id,
            'room_id' => $room->id,
            'proctor_user_id' => $proctor->id,
            'assignment_ids' => [$assignment->id],
        ])->assertOk()->assertJsonPath('updated', 1);

        // Student registration binds the login to the same roster entry.
        $registration = $this->postJson('/api/auth/register', [
            'student_id' => 'S-FLOW-1',
            'name' => 'Integrated Student',
            'email' => 'integrated-student@saras.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertOk()->assertJsonPath('user.role', 'student');
        $student = User::findOrFail($registration->json('user.id'));
        $this->assertDatabaseHas('room_assignments', [
            'id' => $assignment->id,
            'exam_id' => $exam->id,
            'proctor_user_id' => $proctor->id,
            'student_user_id' => $student->id,
        ]);

        // Student submits an answer; its roster assignment makes it visible to the Proctor.
        $this->actingAs($student, 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($student, $exam->id),
            'exam_id' => $exam->id,
            'skill_area' => 'programming',
            'file' => UploadedFile::fake()->createWithContent('answer.py', 'print(1)'),
        ])->assertCreated();
        $submission = Submission::where('student_id', $student->id)->where('exam_id', $exam->id)->firstOrFail();
        $this->assertDatabaseHas('submission_files', ['submission_id' => $submission->id, 'file_type' => 'py']);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $student->id,
            'action' => 'create_submission',
            'resource_id' => $submission->id,
        ]);

        // Once assessment is ready, the assigned Proctor reviews it and confirms the result.
        $submission->update(['status' => 'provisional']);
        $score = FinalScore::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'ai_score' => 78,
                'status' => 'provisional',
            ]
        );

        $this->actingAs($proctor, 'api')->getJson('/api/proctor/roster')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $assignment->id);
        $this->getJson('/api/proctor/review-queue')->assertOk()->assertJsonFragment(['id' => $submission->id]);
        $this->getJson("/api/proctor/submissions/{$submission->id}/review")->assertOk();
        $this->postJson("/api/proctor/submissions/{$submission->id}/review", [
            'faculty_score' => 91,
            'feedback' => 'Clear solution and correct output.',
            'remark' => 'Adjusted after reviewing the submitted work.',
        ])->assertOk()->assertJsonPath('final_score.final_score', 91);

        // Before official release, student sees pipeline status only (unreleased score stays redacted); unassigned Proctor remains denied.
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$submission->id}")
            ->assertOk()
            ->assertJsonPath('status', 'graded')
            ->assertJsonPath('is_officially_released', false)
            ->assertJsonPath('final_score', null)
            ->assertJsonPath('ai_assessment', null);

        $otherProctor = $this->user('proctor', 'flow-other@saras.test');
        $this->actingAs($otherProctor, 'api')->getJson("/api/proctor/submissions/{$submission->id}/review")->assertForbidden();
        $this->assertDatabaseHas('final_scores', [
            'id' => $score->id,
            'reviewed_by' => $proctor->id,
            'final_score' => 91,
            'status' => 'confirmed',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $proctor->id,
            'action' => 'proctor_validation',
            'resource_id' => $submission->id,
        ]);
    }

    public function test_proctor_cannot_read_another_proctors_submission_or_exam(): void
    {
        $proctor = $this->user('proctor');
        $otherProctor = $this->user('proctor', 'scope-other@saras.test');
        $student = $this->user('student');
        $room = Room::create(['name' => 'Lab A', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Assigned exam', 'code' => 'SCOPE-1', 'status' => 'active']);
        $outsideExam = Exam::create(['name' => 'Other exam', 'code' => 'SCOPE-2', 'status' => 'active']);
        RoomAssignment::create([
            'student_id' => 'S-400', 'student_name' => 'Assigned Student', 'room_id' => $room->id,
            'exam_id' => $exam->id, 'student_user_id' => $student->id, 'proctor_user_id' => $otherProctor->id,
        ]);
        $submission = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id, 'skill_area' => 'programming',
            'status' => 'submitted', 'submitted_at' => now(),
        ]);

        $this->actingAs($proctor, 'api')->getJson("/api/submissions/{$submission->id}")->assertForbidden();
        $this->getJson("/api/submissions/{$submission->id}/files")->assertForbidden();
        $this->getJson("/api/proctor/submissions/{$submission->id}/review")->assertForbidden();
        $this->getJson("/api/exams/{$exam->id}")->assertForbidden();
        $this->getJson("/api/exams/{$outsideExam->id}")->assertForbidden();

        $this->actingAs($otherProctor, 'api')->getJson("/api/submissions/{$submission->id}")->assertOk();
        $this->getJson("/api/exams/{$exam->id}")->assertOk();

        $roomlessExam = Exam::create(['name' => 'Roomless exam', 'code' => 'SCOPE-3', 'status' => 'active']);
        RoomAssignment::create([
            'student_id' => 'S-400', 'student_name' => 'Assigned Student', 'room_id' => null,
            'exam_id' => $roomlessExam->id, 'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
        ]);
        $roomlessSubmission = Submission::create([
            'student_id' => $student->id, 'exam_id' => $roomlessExam->id, 'skill_area' => 'word',
            'status' => 'submitted', 'submitted_at' => now(),
        ]);
        $this->actingAs($proctor, 'api')->getJson("/api/proctor/roster")->assertJsonCount(0);
        $this->getJson("/api/exams/{$roomlessExam->id}")->assertForbidden();
        $this->getJson("/api/submissions/{$roomlessSubmission->id}")->assertForbidden();
    }

    private function user(string $role, string $email = ''): User
    {
        static $next = 1;
        return User::create([
            'name' => ucfirst($role),
            'email' => $email !== '' ? $email : $role . $next++ . '@saras.test',
            'password' => 'password123',
            'role' => $role,
        ]);
    }
}
