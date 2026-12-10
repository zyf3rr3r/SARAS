<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\FinalScore;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ScoreHistoryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    public function test_score_changes_need_internal_remarks_and_appear_in_history(): void
    {
        [$submission, $score, $student, $proctor] = $this->submissionWithScore();
        $url = "/api/proctor/submissions/{$submission->id}/review";

        $this->actingAs($proctor, 'api')->postJson($url, ['faculty_score' => 88, 'feedback' => 'Student-facing feedback'])
            ->assertStatus(422);
        $this->assertNull($score->fresh()->final_score);

        $this->postJson($url, ['faculty_score' => 88, 'feedback' => 'Student-facing feedback', 'remark' => 'Checked the query output.'])
            ->assertOk();
        $this->putJson($url, ['faculty_score' => 90])->assertStatus(422);
        $this->putJson($url, ['faculty_score' => 90, 'remark' => 'Corrected the scoring total.'])->assertOk();
        $this->putJson($url, ['faculty_score' => 90])->assertOk();

        $this->getJson("/api/proctor/submissions/{$submission->id}/score-history")
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonPath('data.0.old_score', null)
            ->assertJsonPath('data.0.new_score', 88)
            ->assertJsonPath('data.0.remark', 'Checked the query output.')
            ->assertJsonPath('data.1.new_score', 90)
            ->assertJsonPath('data.1.remark', 'Corrected the scoring total.');

        $this->assertSame('Student-facing feedback', $score->fresh()->faculty_feedback);
        $this->actingAs($student, 'api')->getJson("/api/proctor/submissions/{$submission->id}/score-history")
            ->assertForbidden();
        $this->actingAs($this->user('proctor', 'other-proctor@saras.test'), 'api')
            ->getJson("/api/proctor/submissions/{$submission->id}/score-history")
            ->assertForbidden();
        $this->actingAs($this->user('admin', 'score-admin@saras.test'), 'api')
            ->getJson("/api/proctor/submissions/{$submission->id}/score-history")
            ->assertOk()->assertJsonPath('total', 2);
    }

    public function test_unchanged_first_confirmation_needs_no_remark_and_legacy_history_is_paginated(): void
    {
        [$submission, $score, , $proctor] = $this->submissionWithScore();
        \App\Models\DeterministicCheck::create([
            'submission_id' => $submission->id, 'criterion_code' => 'DB-01', 'check_type' => 'fixture',
            'status' => 'passed', 'evaluation_status' => 'MET', 'score' => 80, 'max_score' => 100,
        ]);
        $this->actingAs($proctor, 'api')->postJson("/api/submissions/{$submission->id}/confirm-score", [])
            ->assertOk();
        $this->assertSame(80.0, $score->fresh()->final_score);

        for ($index = 0; $index < 21; $index++) {
            AuditLog::create([
                'user_id' => $proctor->id,
                'action' => 'proctor_review_update',
                'resource_type' => 'Submission',
                'resource_id' => $submission->id,
                'old_values' => ['final_score' => 80 + $index / 10],
                'new_values' => ['final_score' => 80 + ($index + 1) / 10],
            ]);
        }

        $historyUrl = "/api/proctor/submissions/{$submission->id}/score-history";
        $this->getJson($historyUrl)->assertOk()->assertJsonPath('total', 22)
            ->assertJsonPath('last_page', 2)->assertJsonCount(20, 'data');
        $this->getJson("{$historyUrl}?page=2")->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.remark', null);
    }

    public function test_direct_grading_confirmation_enforces_the_same_remark_rule(): void
    {
        [$submission, $score, , $proctor] = $this->submissionWithScore();
        $url = "/api/submissions/{$submission->id}/confirm-score";

        $this->actingAs($proctor, 'api')->postJson($url, ['faculty_score' => 84])
            ->assertStatus(422);
        $this->assertNull($score->fresh()->final_score);

        $this->postJson($url, ['faculty_score' => 84, 'remark' => 'Rechecked the database constraints.'])
            ->assertOk();
        $this->getJson("/api/proctor/submissions/{$submission->id}/score-history")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.remark', 'Rechecked the database constraints.');
    }

    private function submissionWithScore(): array
    {
        $student = $this->user('student', 'score-student@saras.test');
        $proctor = $this->user('proctor', 'score-proctor@saras.test');
        $room = Room::create(['name' => 'Score Lab', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Score exam', 'code' => 'SCORE-HISTORY', 'status' => 'active']);
        RoomAssignment::create([
            'student_id' => 'S-HISTORY',
            'student_name' => $student->name,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'exam_id' => $exam->id,
            'room_id' => $room->id,
        ]);
        $submission = Submission::create([
            'student_id' => $student->id,
            'exam_id' => $exam->id,
            'skill_area' => 'database',
            'status' => 'provisional',
            'submitted_at' => now(),
        ]);
        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_type' => 'sql',
            'file_path' => 'test.sql',
            'original_name' => 'test.sql',
            'file_size' => 10,
            'mime_type' => 'text/plain',
            'file_hash_sha256' => hash('sha256', 'test'),
        ]);
        $rubric = Rubric::create(['exam_id' => $exam->id, 'created_by' => $proctor->id, 'name' => 'Score Rubric']);
        RubricCriterion::create([
            'rubric_id' => $rubric->id,
            'skill_type' => 'database',
            'criterion_code' => 'DB-01',
            'criteria' => 'Database SQL evaluation',
            'max_points' => 100.0,
            'eval_type' => 'deterministic',
        ]);
        $score = FinalScore::create(['submission_id' => $submission->id, 'ai_score' => 80, 'status' => 'provisional']);
        return [$submission, $score, $student, $proctor];
    }

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role) . ' Reviewer',
            'email' => $email,
            'password' => Hash::make('password123'),
            'role' => $role,
        ]);
    }
}
