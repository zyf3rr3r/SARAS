<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\FinalScore;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Services\OfficialResultService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MissingRubricAndFileReleaseBlockerTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    private function createScope(string $suffix, string $skill = 'word'): array
    {
        $admin = User::create([
            'name'     => 'Admin ' . $suffix,
            'email'    => "admin-{$suffix}@saras.test",
            'password' => bcrypt('password123'),
            'role'     => 'admin',
        ]);

        $proctor = User::create([
            'name'     => 'Proctor ' . $suffix,
            'email'    => "proctor-{$suffix}@saras.test",
            'password' => bcrypt('password123'),
            'role'     => 'proctor',
        ]);

        $student = User::create([
            'name'       => 'Student ' . $suffix,
            'email'      => "student-{$suffix}@saras.test",
            'student_id' => '2026-' . substr(md5($suffix), 0, 5),
            'password'   => bcrypt('password123'),
            'role'       => 'student',
        ]);

        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY-' . $suffix,
            'status'            => 'active',
            'is_active'         => true,
        ]);

        $exam = Exam::create([
            'revalida_cycle_id'     => $cycle->id,
            'name'                  => 'Exam ' . $suffix,
            'code'                  => 'EX-' . $suffix,
            'status'                => 'active',
            'required_skills_count' => 1,
            'created_by'            => $admin->id,
        ]);

        ExamSkill::create([
            'exam_id'          => $exam->id,
            'skill_type'       => $skill,
            'task_description' => ucfirst($skill) . ' assessment',
            'enabled'          => true,
        ]);

        StudentRevalidaAssignment::create([
            'student_id'        => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status'            => 'assigned',
            'assigned_by'       => $admin->id,
        ]);

        $room = Room::create(['name' => 'Room ' . $suffix, 'capacity' => 30]);

        RoomAssignment::create([
            'student_id'      => $student->student_id,
            'student_name'    => $student->name,
            'exam_id'         => $exam->id,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'room_id'         => $room->id,
            'seat_number'     => 'PC-01',
        ]);

        return compact('admin', 'proctor', 'student', 'cycle', 'exam', 'room');
    }

    public function test_cannot_confirm_or_release_when_submission_files_are_missing(): void
    {
        $scope = $this->createScope('NO-FILE', 'word');

        // Create Rubric
        $rubric = Rubric::create(['exam_id' => $scope['exam']->id, 'created_by' => $scope['admin']->id, 'name' => 'R1']);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'word',
            'criterion_code' => 'WP-01',
            'criteria'       => 'Title check',
            'max_points'     => 20.0,
            'eval_type'      => 'deterministic',
        ]);

        // Create submission WITHOUT any SubmissionFile
        $sub = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'status'     => 'submitted',
        ]);

        FinalScore::create([
            'submission_id'     => $sub->id,
            'awarded_points'    => 0.0,
            'max_points'        => 20.0,
            'unresolved_points' => 0.0,
        ]);

        // Attempt proctor confirmation via FacultyController
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/faculty/submissions/{$sub->id}/review", [
                'proctor_score' => 15.0,
                'remark'        => 'Attempting confirmation without files',
            ])
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Cannot confirm evaluation: this competency has no submitted assessment file.']);

        // Check OfficialResultService blocker
        $state = app(OfficialResultService::class)->evaluate($scope['student'], $scope['cycle'], $scope['exam']);
        $this->assertFalse($state['ready_for_release']);
        $this->assertTrue(collect($state['blockers'])->contains('code', 'missing_submission_file'));

        // Attempt official release via Proctor API
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/students/{$scope['student']->id}/release?cycle_id={$scope['cycle']->id}&exam_id={$scope['exam']->id}")
            ->assertStatus(422);
    }

    public function test_cannot_confirm_or_release_when_rubric_criteria_are_missing(): void
    {
        $scope = $this->createScope('NO-RUBRIC', 'word');

        // Create submission with a file
        $sub = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'status'     => 'submitted',
        ]);

        SubmissionFile::create([
            'submission_id'    => $sub->id,
            'file_type'        => 'docx',
            'file_path'        => 'dummy.docx',
            'original_name'    => 'dummy.docx',
            'file_size'        => 100,
            'mime_type'        => 'application/octet-stream',
            'file_hash_sha256' => hash('sha256', 'dummy'),
        ]);

        FinalScore::create([
            'submission_id'     => $sub->id,
            'awarded_points'    => 0.0,
            'max_points'        => 100.0,
            'unresolved_points' => 0.0,
        ]);

        // No RubricCriterion exists on $scope['exam'] for 'word'
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/faculty/submissions/{$sub->id}/review", [
                'proctor_score' => 50.0,
                'remark'        => 'Attempting confirmation without rubric',
            ])
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Cannot confirm evaluation: mandatory rubric criteria are not configured for this examination competency.']);

        // Check OfficialResultService blocker
        $state = app(OfficialResultService::class)->evaluate($scope['student'], $scope['cycle'], $scope['exam']);
        $this->assertFalse($state['ready_for_release']);
        $this->assertTrue(collect($state['blockers'])->contains('code', 'missing_mandatory_rubric'));
    }

    public function test_legitimate_zero_point_performance_can_be_confirmed_and_released(): void
    {
        $scope = $this->createScope('ZERO-EARNED', 'word');

        // Create Rubric
        $rubric = Rubric::create(['exam_id' => $scope['exam']->id, 'created_by' => $scope['admin']->id, 'name' => 'R1']);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'word',
            'criterion_code' => 'WP-01',
            'criteria'       => 'Title check',
            'max_points'     => 20.0,
            'eval_type'      => 'deterministic',
        ]);

        // Create submission WITH valid file
        $sub = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'status'     => 'submitted',
        ]);

        SubmissionFile::create([
            'submission_id'    => $sub->id,
            'file_type'        => 'docx',
            'file_path'        => 'blank.docx',
            'original_name'    => 'blank.docx',
            'file_size'        => 50,
            'mime_type'        => 'application/octet-stream',
            'file_hash_sha256' => hash('sha256', 'blank'),
        ]);

        FinalScore::create([
            'submission_id'     => $sub->id,
            'awarded_points'    => 0.0,
            'max_points'        => 20.0,
            'unresolved_points' => 0.0,
            'final_score'       => 0.0,
            'percentage_score'  => 0.0,
        ]);

        // Proctor confirms legitimate 0 score
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/faculty/submissions/{$sub->id}/review", [
                'proctor_score' => 0.0,
                'remark'        => 'Student submitted empty document; confirmed 0 points earned.',
            ])
            ->assertOk();

        // Release should succeed
        $state = app(OfficialResultService::class)->evaluate($scope['student'], $scope['cycle'], $scope['exam']);
        $this->assertTrue($state['ready_for_release']);

        $this->actingAs($scope['proctor'], 'api')
            ->postConfirmedRelease("/api/proctor/students/{$scope['student']->id}/release?cycle_id={$scope['cycle']->id}&exam_id={$scope['exam']->id}")
            ->assertOk()
            ->assertJsonPath('released_count', 1);

        // Student summary displays 0/20 (0.0%) -> RETAKE
        $this->actingAs($scope['student'], 'api')
            ->getJson("/api/results/student/{$scope['student']->id}/summary?cycle_id={$scope['cycle']->id}&exam_id={$scope['exam']->id}")
            ->assertOk()
            ->assertJsonPath('is_released', true)
            ->assertJsonPath('competencies.0.score', 0)
            ->assertJsonPath('competencies.0.max_score', 20)
            ->assertJsonPath('competencies.0.percentage', 0);
    }
}
