<?php

namespace Tests\Feature;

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
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OfficialResultIntegrityTest extends TestCase
{
    use RefreshDatabase;

    public function test_incomplete_assessment_has_no_official_composite_standing_or_pdf(): void
    {
        $scope = $this->scope('INCOMPLETE', ['word', 'database']);
        $this->confirmedScore($scope, 'word', 91, true);

        $query = $this->scopeQuery($scope);
        $this->actingAs($scope['student'], 'api')
            ->getJson("/api/results/student/{$scope['student']->id}/summary?{$query}")
            ->assertOk()
            ->assertJsonPath('result_status', 'incomplete')
            ->assertJsonPath('is_released', false)
            ->assertJsonPath('overall_score', null)
            ->assertJsonPath('academic_standing', null)
            ->assertJsonPath('can_download_pdf', false)
            ->assertJsonPath('competencies.0.score', null);

        $this->get("/api/results/student/{$scope['student']->id}/pdf?{$query}")
            ->assertForbidden();
    }

    public function test_one_completed_competency_does_not_release_pending_assigned_competencies(): void
    {
        $scope = $this->scope('PARTIAL', ['word', 'database']);
        $wordScore = $this->confirmedScore($scope, 'word', 88);
        $databaseSubmission = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id' => $scope['exam']->id,
            'skill_area' => 'database',
            'status' => 'provisional',
            'submitted_at' => now(),
        ]);
        $databaseScore = FinalScore::create([
            'submission_id' => $databaseSubmission->id,
            'ai_score' => 79,
            'final_score' => 79,
            'status' => 'provisional',
        ]);

        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/students/{$scope['student']->id}/release", $this->scopePayload($scope))
            ->assertUnprocessable();

        $this->assertFalse((bool) $wordScore->fresh()->is_released);
        $this->assertFalse((bool) $databaseScore->fresh()->is_released);
    }

    public function test_release_for_one_cycle_does_not_modify_another_cycle(): void
    {
        $student = $this->user('student', 'cycle-student@saras.test', 'S-CYCLE');
        $proctor = $this->user('proctor', 'cycle-proctor@saras.test');
        $first = $this->scope('CYCLE-A', ['word'], $student, $proctor);
        $second = $this->scope('CYCLE-B', ['database'], $student, $proctor);
        $firstScore = $this->confirmedScore($first, 'word', 86);
        $secondScore = $this->confirmedScore($second, 'database', 84);

        $this->actingAs($proctor, 'api')
            ->postJson("/api/proctor/students/{$student->id}/release", $this->scopePayload($first))
            ->assertOk()
            ->assertJsonPath('released_count', 1);

        $this->assertTrue((bool) $firstScore->fresh()->is_released);
        $this->assertFalse((bool) $secondScore->fresh()->is_released);
    }

    public function test_administrator_is_denied_score_confirmation_and_release(): void
    {
        $scope = $this->scope('ADMIN-DENIED', ['word']);
        $admin = $this->user('admin', 'academic-admin@saras.test');
        $submission = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id' => $scope['exam']->id,
            'skill_area' => 'word',
            'status' => 'provisional',
            'submitted_at' => now(),
        ]);
        FinalScore::create([
            'submission_id' => $submission->id,
            'ai_score' => 80,
            'status' => 'provisional',
        ]);

        $this->actingAs($admin, 'api')
            ->postJson("/api/submissions/{$submission->id}/run-checks")
            ->assertForbidden();

        $this->postJson("/api/submissions/{$submission->id}/run-ai-assessment")
            ->assertForbidden();

        $this->postJson("/api/submissions/{$submission->id}/grade")
            ->assertForbidden();

        $this->actingAs($admin, 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'faculty_score' => 82,
                'feedback' => 'Administrative scoring must be denied.',
            ])
            ->assertForbidden();

        $this->postJson("/api/submissions/{$submission->id}/confirm-score", [
            'faculty_score' => 82,
            'feedback' => 'Administrative confirmation must be denied.',
        ])->assertForbidden();

        $this->postJson(
            "/api/proctor/students/{$scope['student']->id}/release",
            $this->scopePayload($scope)
        )->assertForbidden();
    }

    public function test_authorized_proctor_can_confirm_without_automatic_release(): void
    {
        $scope = $this->scope('CONFIRM-ONLY', ['word']);
        $submission = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id' => $scope['exam']->id,
            'skill_area' => 'word',
            'status' => 'provisional',
            'submitted_at' => now(),
        ]);
        $score = FinalScore::create([
            'submission_id' => $submission->id,
            'ai_score' => 80,
            'status' => 'provisional',
        ]);

        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'faculty_score' => 87,
                'feedback' => 'Confirmed by the assigned Proctor.',
                'release_result' => true,
            ])
            ->assertOk()
            ->assertJsonPath('final_score.status', 'confirmed')
            ->assertJsonPath('final_score.is_released', false);

        $score->refresh();
        $this->assertSame(87.0, (float) $score->final_score);
        $this->assertFalse((bool) $score->is_released);
        $this->assertNull($score->released_at);
        $this->assertNull($score->released_by);
    }

    public function test_complete_explicitly_released_assessment_generates_pdf_and_repeat_release_is_safe(): void
    {
        $scope = $this->scope('PDF-READY', ['word', 'database']);
        $this->confirmedScore($scope, 'word', 90);
        $this->confirmedScore($scope, 'database', 85);

        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/students/{$scope['student']->id}/release", $this->scopePayload($scope))
            ->assertOk()
            ->assertJsonPath('released_count', 2)
            ->assertJsonPath('already_released', false);

        $this->postJson("/api/proctor/students/{$scope['student']->id}/release", $this->scopePayload($scope))
            ->assertOk()
            ->assertJsonPath('released_count', 0)
            ->assertJsonPath('already_released', true);

        $this->assertDatabaseCount('audit_logs', 1);

        $query = $this->scopeQuery($scope);
        $this->actingAs($scope['student'], 'api')
            ->getJson("/api/results/student/{$scope['student']->id}/summary?{$query}")
            ->assertOk()
            ->assertJsonPath('result_status', 'released')
            ->assertJsonPath('is_released', true)
            ->assertJsonPath('overall_score', null)
            ->assertJsonPath('academic_standing', null)
            ->assertJsonPath('can_download_pdf', true)
            ->assertJsonCount(2, 'competencies');

        $this->get("/api/results/student/{$scope['student']->id}/pdf?{$query}")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
    }

    public function test_confirmed_web_development_competency_can_be_released(): void
    {
        $scope = $this->scope('WEB-RELEASE', ['web_development']);
        $score = $this->confirmedScore($scope, 'web_development', 89);

        $this->actingAs($scope['proctor'], 'api')
            ->postJson(
                "/api/proctor/students/{$scope['student']->id}/release",
                $this->scopePayload($scope)
            )
            ->assertOk()
            ->assertJsonPath('released_count', 1)
            ->assertJsonPath('required_competencies.0', 'web_development');

        $this->assertTrue((bool) $score->fresh()->is_released);
    }

    private function scope(
        string $suffix,
        array $skills,
        ?User $student = null,
        ?User $proctor = null
    ): array {
        $student ??= $this->user('student', strtolower($suffix) . '-student@saras.test', 'S-' . $suffix);
        $proctor ??= $this->user('proctor', strtolower($suffix) . '-proctor@saras.test');
        $admin = User::where('role', 'admin')->first() ?? $this->user('admin', strtolower($suffix) . '-admin@saras.test');
        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY-' . $suffix,
            'status' => 'active',
            'is_active' => true,
        ]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name' => 'Practical ' . $suffix,
            'code' => 'EXAM-' . $suffix,
            'status' => 'active',
            'created_by' => $admin->id,
        ]);
        foreach ($skills as $skill) {
            ExamSkill::create([
                'exam_id' => $exam->id,
                'skill_type' => $skill,
                'task_description' => ucfirst($skill) . ' task',
                'enabled' => true,
            ]);
        }

        StudentRevalidaAssignment::create([
            'student_id' => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status' => 'assigned',
            'assigned_by' => $admin->id,
        ]);
        $room = Room::create(['name' => 'Lab ' . $suffix, 'capacity' => 30]);
        RoomAssignment::create([
            'student_id' => $student->student_id,
            'student_name' => $student->name,
            'exam_id' => $exam->id,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'room_id' => $room->id,
            'seat_number' => 'PC-01',
        ]);

        return compact('student', 'proctor', 'admin', 'cycle', 'exam', 'room');
    }

    private function confirmedScore(array $scope, string $skill, float $score, bool $released = false): FinalScore
    {
        $submission = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id' => $scope['exam']->id,
            'skill_area' => $skill,
            'status' => 'graded',
            'submitted_at' => now(),
        ]);

        return FinalScore::create([
            'submission_id' => $submission->id,
            'faculty_score' => $score,
            'proctor_score' => $score,
            'final_score' => $score,
            'faculty_feedback' => 'Approved feedback for ' . $skill,
            'proctor_feedback' => 'Approved feedback for ' . $skill,
            'reviewed_by' => $scope['proctor']->id,
            'status' => 'confirmed',
            'confirmed_at' => now(),
            'is_released' => $released,
            'released_at' => $released ? now() : null,
            'released_by' => $released ? $scope['proctor']->id : null,
        ]);
    }

    private function user(string $role, string $email, ?string $studentId = null): User
    {
        return User::create([
            'name' => ucfirst($role) . ' Test User',
            'email' => $email,
            'student_id' => $studentId,
            'password' => Hash::make('password123'),
            'role' => $role,
        ]);
    }

    private function scopePayload(array $scope): array
    {
        return [
            'cycle_id' => $scope['cycle']->id,
            'exam_id' => $scope['exam']->id,
        ];
    }

    private function scopeQuery(array $scope): string
    {
        return http_build_query($this->scopePayload($scope));
    }
}
