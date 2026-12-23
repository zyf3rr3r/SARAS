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
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class OfficialResultIntegrityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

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
            ->postConfirmedRelease("/api/proctor/students/{$student->id}/release", $this->scopePayload($first))
            ->assertOk()
            ->assertJsonPath('released_count', 1);

        $this->assertTrue((bool) $firstScore->fresh()->is_released);
        $this->assertFalse((bool) $secondScore->fresh()->is_released);
    }

    public function test_edp_administrator_cannot_independently_confirm_score_or_release_official_results(): void
    {
        $scope = $this->scope('ADMIN-SEPARATION', ['word']);
        $admin = $this->user('admin', 'academic-admin@saras.test');
        $submission = Submission::create([
            'student_id' => $scope['student']->id,
            'exam_id' => $scope['exam']->id,
            'skill_area' => 'word',
            'status' => 'provisional',
            'submitted_at' => now(),
        ]);
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_name'     => 'document.docx',
            'file_path'     => 'submissions/' . $submission->id . '/document.docx',
            'file_type'     => 'docx',
            'file_size'     => 1024,
        ]);
        FinalScore::create([
            'submission_id' => $submission->id,
            'ai_score' => 80,
            'status' => 'provisional',
        ]);

        // EDP/Admin can run technical evaluation pipeline checks
        $this->actingAs($admin, 'api')
            ->postJson("/api/submissions/{$submission->id}/run-checks")
            ->assertOk();

        // EDP/Admin cannot independently award or confirm grades
        $this->postJson("/api/proctor/submissions/{$submission->id}/review", [
            'faculty_score' => 88,
            'feedback' => 'Attempted by Administrator.',
            'remark' => 'Adjusted after reviewing the submitted work.',
        ])->assertForbidden();

        // EDP/Admin cannot independently release grades
        $this->postJson(
            "/api/proctor/students/{$scope['student']->id}/release",
            $this->scopePayload($scope)
        )->assertForbidden();

        // Assigned Proctor can confirm and release
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'faculty_score' => 88,
                'feedback' => 'Confirmed by assigned Proctor.',
                'remark' => 'Adjusted after reviewing the submitted work.',
            ])
            ->assertOk()
            ->assertJsonPath('final_score.status', 'confirmed')
            ->assertJsonPath('final_score.final_score', 88);

        $this->postConfirmedRelease(
            "/api/proctor/students/{$scope['student']->id}/release",
            $this->scopePayload($scope)
        )
            ->assertOk()
            ->assertJsonPath('released_count', 1);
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
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_name'     => 'document.docx',
            'file_path'     => 'submissions/' . $submission->id . '/document.docx',
            'file_type'     => 'docx',
            'file_size'     => 1024,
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
                'remark' => 'Adjusted after reviewing the submitted work.',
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

    public function test_release_requires_confirmation_and_a_current_preview_for_every_subject(): void
    {
        $scope = $this->scope('REVISION', ['word', 'database']);
        $first = $this->confirmedScore($scope, 'word', 90);
        $second = $this->confirmedScore($scope, 'database', 85);
        $url = "/api/proctor/students/{$scope['student']->id}/release";
        $summary = "/api/results/student/{$scope['student']->id}/summary?" . $this->scopeQuery($scope);
        $this->actingAs($scope['student'], 'api')->getJson($summary)->assertOk()->assertJsonPath('release_revision', null);
        $preview = $this->actingAs($scope['proctor'], 'api')->getJson($summary)
            ->assertOk()->assertJsonCount(2, 'competencies');
        $body = $this->scopePayload($scope) + ['release_revision' => $preview->json('release_revision')];
        $this->postJson($url, $body)->assertUnprocessable()->assertJsonValidationErrors('confirm_release');
        $second->update(['proctor_feedback' => 'A second evaluator changed this feedback.']);
        $this->postJson($url, $body + ['confirm_release' => true])->assertConflict();
        $this->assertFalse((bool) $first->fresh()->is_released);
        $this->assertFalse((bool) $second->fresh()->is_released);
        $this->postConfirmedRelease($url, $this->scopePayload($scope))->assertOk();
    }

    public function test_complete_explicitly_released_assessment_generates_pdf_and_repeat_release_is_safe(): void
    {
        $scope = $this->scope('PDF-READY', ['word', 'database']);
        $this->confirmedScore($scope, 'word', 90);
        $this->confirmedScore($scope, 'database', 85);

        $this->actingAs($scope['proctor'], 'api')
            ->postConfirmedRelease("/api/proctor/students/{$scope['student']->id}/release", $this->scopePayload($scope))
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
        config(['saras.enable_web_dev' => true]);
        $scope = $this->scope('WEB-RELEASE', ['web_development']);
        $score = $this->confirmedScore($scope, 'web_development', 89);

        $this->actingAs($scope['proctor'], 'api')
            ->postConfirmedRelease(
                "/api/proctor/students/{$scope['student']->id}/release",
                $this->scopePayload($scope)
            )
            ->assertOk()
            ->assertJsonPath('released_count', 1)
            ->assertJsonPath('required_competencies.0', 'web_development');

        $this->assertTrue((bool) $score->fresh()->is_released);
    }

    public function test_exam_ranking_uses_released_equal_skill_averages_and_roster_scoped_competition_ranks(): void
    {
        config(['saras.allow_synthetic_ranking' => true]);
        $scope = $this->scope('RANK', ['word', 'database']);
        $this->confirmedScore($scope, 'word', 90, true);
        $this->confirmedScore($scope, 'database', 80, true);

        $otherProctor = $this->user('proctor', 'rank-other-proctor@saras.test');
        $peer = $this->user('student', 'rank-peer@saras.test', 'S-RANK-PEER');
        $peerScope = $this->assignedCandidate($scope, $peer, $otherProctor);
        $this->confirmedScore($peerScope, 'word', 85, true);
        $this->confirmedScore($peerScope, 'database', 85, true);

        $rounded = $this->user('student', 'rank-rounded@saras.test', 'S-RANK-ROUNDED');
        $roundedScope = $this->assignedCandidate($scope, $rounded, $scope['proctor']);
        $this->confirmedScore($roundedScope, 'word', 80, true);
        $this->confirmedScore($roundedScope, 'database', 80.01, true);

        $lower = $this->user('student', 'rank-lower@saras.test', 'S-RANK-LOWER');
        $lowerScope = $this->assignedCandidate($scope, $lower, $scope['proctor']);
        $this->confirmedScore($lowerScope, 'word', 70, true);
        $this->confirmedScore($lowerScope, 'database', 70, true);

        $incomplete = $this->user('student', 'rank-incomplete@saras.test', 'S-RANK-INCOMPLETE');
        $incompleteScope = $this->assignedCandidate($scope, $incomplete, $scope['proctor']);
        $this->confirmedScore($incompleteScope, 'word', 99, true);

        $unreleased = $this->user('student', 'rank-unreleased@saras.test', 'S-RANK-UNRELEASED');
        $unreleasedScope = $this->assignedCandidate($scope, $unreleased, $scope['proctor']);
        $this->confirmedScore($unreleasedScope, 'word', 98, true);
        $this->confirmedScore($unreleasedScope, 'database', 98, false);

        $otherExam = $this->scope('RANK-OTHER-EXAM', ['word', 'database']);
        $this->confirmedScore($otherExam, 'word', 99, true);
        $this->confirmedScore($otherExam, 'database', 99, true);

        $url = "/api/analytics/exam/{$scope['exam']->id}/ranking";
        $this->actingAs($scope['admin'], 'api')->getJson($url)
            ->assertOk()
            ->assertJsonPath('eligible_count', 4)
            ->assertJsonPath('ranking.0.student_id', $scope['student']->id)
            ->assertJsonPath('ranking.0.rank', 1)
            ->assertJsonPath('ranking.0.overall_average', 85)
            ->assertJsonPath('ranking.0.competency_count', 2)
            ->assertJsonPath('ranking.1.student_id', $peer->id)
            ->assertJsonPath('ranking.1.rank', 1)
            ->assertJsonPath('ranking.2.rank', 3)
            ->assertJsonPath('ranking.2.overall_average', 80.01)
            ->assertJsonPath('ranking.3.rank', 4);

        $this->actingAs($scope['proctor'], 'api')->getJson($url)
            ->assertOk()->assertJsonPath('eligible_count', 3)
            ->assertJsonPath('ranking.0.rank', 1)
            ->assertJsonPath('ranking.1.rank', 2)
            ->assertJsonPath('ranking.2.rank', 3);
        $this->actingAs($otherProctor, 'api')->getJson($url)
            ->assertOk()->assertJsonPath('eligible_count', 1)
            ->assertJsonPath('ranking.0.rank', 1)
            ->assertJsonPath('ranking.0.student_id', $peer->id);
        $this->actingAs($scope['student'], 'api')->getJson($url)->assertForbidden();
        $this->actingAs($scope['admin'], 'api')
            ->getJson("/api/analytics/exam/{$otherExam['exam']->id}/ranking")
            ->assertOk()->assertJsonPath('eligible_count', 1)
            ->assertJsonPath('ranking.0.overall_average', 99);
    }

    public function test_exam_ranking_is_empty_until_results_are_released_and_denies_unassigned_proctors(): void
    {
        $scope = $this->scope('RANK-EMPTY', ['word']);
        $url = "/api/analytics/exam/{$scope['exam']->id}/ranking";

        $this->actingAs($scope['proctor'], 'api')->getJson($url)
            ->assertOk()->assertJsonPath('eligible_count', 0)->assertJsonCount(0, 'ranking');
        $this->actingAs($this->user('proctor', 'rank-unassigned@saras.test'), 'api')
            ->getJson($url)->assertForbidden();
    }

    private function assignedCandidate(array $scope, User $student, User $proctor): array
    {
        StudentRevalidaAssignment::create([
            'student_id' => $student->id,
            'revalida_cycle_id' => $scope['cycle']->id,
            'status' => 'assigned',
            'assigned_by' => $scope['admin']->id,
        ]);
        RoomAssignment::create([
            'student_id' => $student->student_id,
            'student_name' => $student->name,
            'exam_id' => $scope['exam']->id,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'room_id' => $scope['room']->id,
            'seat_number' => 'PC-02',
        ]);

        return array_merge($scope, ['student' => $student, 'proctor' => $proctor]);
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
        $rubric = Rubric::create([
            'exam_id' => $exam->id,
            'title'   => 'Standard Rubric ' . $suffix,
            'status'  => 'approved',
        ]);
        foreach ($skills as $skill) {
            ExamSkill::create([
                'exam_id' => $exam->id,
                'skill_type' => $skill,
                'task_description' => ucfirst($skill) . ' task',
                'enabled' => true,
            ]);
            RubricCriterion::create([
                'rubric_id'      => $rubric->id,
                'skill_type'     => $skill,
                'criterion_code' => strtoupper(substr($skill, 0, 3)) . '-01',
                'criteria'       => ucfirst($skill) . ' reference criterion',
                'max_points'     => 100.0,
                'eval_type'      => 'deterministic',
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

        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_name'     => 'reference.' . ($skill === 'word' ? 'docx' : 'sql'),
            'file_path'     => 'submissions/' . $submission->id . '/file.bin',
            'file_type'     => 'bin',
            'file_size'     => 1024,
        ]);

        return FinalScore::create([
            'submission_id' => $submission->id,
            'faculty_score' => $score,
            'proctor_score' => $score,
            'final_score' => $score,
            'max_points' => 100,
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
