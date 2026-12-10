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

class OfficialScoreNormalizationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    private function makeScope(array $skills): array
    {
        $mk = fn (string $role, string $email, ?string $sid = null) => User::create([
            'name' => ucfirst($role), 'email' => $email, 'student_id' => $sid,
            'password' => Hash::make('password123'), 'role' => $role,
        ]);
        $admin = $mk('admin', 'norm-admin@saras.test');
        $proctor = $mk('proctor', 'norm-proctor@saras.test');
        $student = $mk('student', 'norm-student@saras.test', 'S-NORM');
        $cycle = RevalidaCycle::create(['school_year_label' => 'SY-NORM', 'status' => 'active', 'is_active' => true]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id, 'name' => 'Norm', 'code' => 'NORM-1',
            'status' => 'active', 'created_by' => $admin->id,
        ]);
        foreach ($skills as $skill) {
            ExamSkill::create(['exam_id' => $exam->id, 'skill_type' => $skill, 'task_description' => $skill, 'enabled' => true]);
        }
        StudentRevalidaAssignment::create([
            'student_id' => $student->id, 'revalida_cycle_id' => $cycle->id,
            'status' => 'assigned', 'assigned_by' => $admin->id,
        ]);
        $room = Room::create(['name' => 'Lab Norm', 'capacity' => 30]);
        RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'exam_id' => $exam->id, 'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id, 'room_id' => $room->id, 'seat_number' => 'PC-01',
        ]);

        return compact('admin', 'proctor', 'student', 'cycle', 'exam');
    }

    private function released(array $s, string $skill, float $awarded, ?float $max): FinalScore
    {
        $sub = Submission::create([
            'student_id' => $s['student']->id, 'exam_id' => $s['exam']->id,
            'skill_area' => $skill, 'status' => 'graded', 'submitted_at' => now(),
        ]);

        return FinalScore::create([
            'submission_id' => $sub->id, 'awarded_points' => $max ? $awardedOrNull = $awarded : null,
            'max_points' => $max, 'unresolved_points' => 0,
            'final_score' => $awarded, 'proctor_score' => $awarded, 'faculty_score' => $awarded,
            'percentage_score' => $max ? round($awarded / $max * 100, 2) : $awarded,
            'proctor_feedback' => 'ok', 'faculty_feedback' => 'ok',
            'reviewed_by' => $s['proctor']->id, 'status' => 'confirmed', 'confirmed_at' => now(),
            'is_released' => true, 'released_at' => now(), 'released_by' => $s['proctor']->id,
        ]);
    }

    public function test_released_summary_keeps_raw_points_and_rubric_maximum(): void
    {
        $s = $this->makeScope(['word', 'spreadsheet']);
        $this->released($s, 'word', 14, 20);
        $this->released($s, 'spreadsheet', 15, 20);

        $res = $this->actingAs($s['student'], 'api')
            ->getJson("/api/results/student/{$s['student']->id}/summary?cycle_id={$s['cycle']->id}&exam_id={$s['exam']->id}")
            ->assertOk()->assertJsonPath('is_released', true);

        $by = collect($res->json('competencies'))->keyBy('key');
        $this->assertEquals(14.0, $by['word']['score']);
        $this->assertEquals(20.0, $by['word']['max_score']);
        $this->assertEquals(70.0, $by['word']['percentage']);
        $this->assertEquals(15.0, $by['spreadsheet']['score']);
        $this->assertEquals(20.0, $by['spreadsheet']['max_score']);
        $this->assertEquals(75.0, $by['spreadsheet']['percentage']);
    }

    public function test_rubrics_with_different_maximums_are_not_forced_to_twenty(): void
    {
        $s = $this->makeScope(['word', 'database']);
        $this->released($s, 'word', 30, 40);
        $this->released($s, 'database', 20, 20);

        $res = $this->actingAs($s['student'], 'api')
            ->getJson("/api/results/student/{$s['student']->id}/summary?cycle_id={$s['cycle']->id}&exam_id={$s['exam']->id}")
            ->assertOk();
        $by = collect($res->json('competencies'))->keyBy('key');
        $this->assertEquals(40.0, $by['word']['max_score']);
        $this->assertEquals(75.0, $by['word']['percentage']);
        $this->assertEquals(100.0, $by['database']['percentage']);
    }

    public function test_legacy_score_without_max_points_has_no_normalized_percentage(): void
    {
        $s = $this->makeScope(['word']);
        $this->released($s, 'word', 88, null);

        $res = $this->actingAs($s['student'], 'api')
            ->getJson("/api/results/student/{$s['student']->id}/summary?cycle_id={$s['cycle']->id}&exam_id={$s['exam']->id}")
            ->assertOk();
        $this->assertNull($res->json('competencies.0.max_score'));
        $this->assertNull($res->json('competencies.0.percentage'));
    }

    public function test_ranking_averages_percentages_not_raw_points(): void
    {
        config(['saras.allow_synthetic_ranking' => true]);
        $s = $this->makeScope(['word', 'spreadsheet']);
        $this->released($s, 'word', 14, 20);
        $this->released($s, 'spreadsheet', 15, 20);

        $this->actingAs($s['admin'], 'api')
            ->getJson("/api/analytics/exam/{$s['exam']->id}/ranking")
            ->assertOk()
            ->assertJsonPath('ranking.0.overall_average', 72.5);
    }

    public function test_released_pdf_still_renders_with_non_hundred_maximum(): void
    {
        $s = $this->makeScope(['word']);
        $this->released($s, 'word', 14, 20);

        $this->actingAs($s['student'], 'api')
            ->get("/api/results/student/{$s['student']->id}/pdf?cycle_id={$s['cycle']->id}&exam_id={$s['exam']->id}")
            ->assertOk()->assertHeader('content-type', 'application/pdf');
    }

    public function test_proctor_cannot_confirm_more_points_than_the_rubric_maximum(): void
    {
        $s = $this->makeScope(['word']);
        $sub = Submission::create([
            'student_id' => $s['student']->id, 'exam_id' => $s['exam']->id,
            'skill_area' => 'word', 'status' => 'provisional', 'submitted_at' => now(),
        ]);
        FinalScore::create([
            'submission_id' => $sub->id, 'awarded_points' => 14, 'max_points' => 20,
            'unresolved_points' => 0, 'final_score' => 14, 'status' => 'provisional',
        ]);

        $this->actingAs($s['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$sub->id}/review", ['proctor_score' => 21, 'remark' => 'too high'])
            ->assertStatus(422);
    }
}
