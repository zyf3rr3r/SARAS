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
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class ScopeFeatureFlagsTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_scope_flags_are_false_and_block_new_web_dev_exams_and_unguessed_year4_seeding(): void
    {
        $this->assertFalse((bool) config('saras.enable_web_dev'));
        $this->assertFalse((bool) config('saras.enable_attendance'));

        $admin = User::create([
            'name' => 'Scope Admin',
            'email' => 'scope-flag-admin@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'admin',
        ]);

        // Explicit web_development skill is rejected when SARAS_ENABLE_WEB_DEV=false
        $this->actingAs($admin, 'api')
            ->postJson('/api/exams', [
                'name' => 'Blocked Web Dev Exam',
                'code' => 'BLK-WEB-1',
                'year_level' => '4th Year',
                'skills' => [
                    ['skill_type' => 'web_development', 'enabled' => true],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('skills.0.skill_type');

        // 4th Year exam without explicit skills refuses to guess a competency combination
        $this->actingAs($admin, 'api')
            ->postJson('/api/exams', [
                'name' => 'Unguessed Year 4 Exam',
                'code' => 'UNG-Y4-1',
                'year_level' => '4th Year',
            ])
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Explicit competency configuration is required for this year level when Web Development is disabled.']);

        // Explicit official competencies succeed cleanly
        $this->actingAs($admin, 'api')
            ->postJson('/api/exams', [
                'name' => 'Official 4-Competency Exam',
                'code' => 'OFF-4C-1',
                'year_level' => '4th Year',
                'skills' => [
                    ['skill_type' => 'word', 'enabled' => true],
                    ['skill_type' => 'spreadsheet', 'enabled' => true],
                    ['skill_type' => 'database', 'enabled' => true],
                    ['skill_type' => 'programming', 'programming_language' => 'python', 'enabled' => true],
                ],
            ])
            ->assertCreated();
    }

    public function test_historical_web_dev_exam_is_read_only_and_excluded_from_current_results(): void
    {
        $this->assertFalse((bool) config('saras.enable_web_dev'));

        $admin = User::create([
            'name' => 'Hist Admin', 'email' => 'hist-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $proctor = User::create([
            'name' => 'Hist Proctor', 'email' => 'hist-proctor@saras.test', 'password' => bcrypt('password123'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Hist Student', 'email' => 'hist-student@saras.test', 'password' => bcrypt('password123'), 'role' => 'student',
        ]);

        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY 2025-2026', 'status' => 'active', 'is_active' => true,
        ]);
        $room = Room::create(['name' => 'Lab H1', 'capacity' => 30]);

        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name' => 'Historical Web Dev Exam',
            'code' => 'HIST-WEB-1',
            'year_level' => '4th Year',
            'status' => 'active',
        ]);
        ExamSkill::create([
            'exam_id' => $exam->id, 'skill_type' => 'web_development', 'enabled' => true,
        ]);

        // Editing unrelated fields on a historical exam containing web_development must succeed
        $this->actingAs($admin, 'api')
            ->putJson("/api/exams/{$exam->id}", ['name' => 'Historical Web Dev Exam (Renamed)'])
            ->assertUnprocessable();
        $this->assertSame('Historical Web Dev Exam', $exam->fresh()->name);

        StudentRevalidaAssignment::create([
            'student_id' => $student->id, 'revalida_cycle_id' => $cycle->id, 'status' => 'assigned',
        ]);
        RoomAssignment::create([
            'student_id' => 'HIST-01', 'student_name' => 'Hist Student',
            'room_id' => $room->id, 'exam_id' => $exam->id,
            'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
        ]);

        $rubric = Rubric::create([
            'exam_id' => $exam->id, 'created_by' => $proctor->id, 'name' => 'Historical Rubric',
            'version' => 1, 'status' => 'approved', 'approved_by' => $proctor->id, 'approved_at' => now(),
        ]);
        RubricCriterion::create([
            'rubric_id' => $rubric->id, 'skill_type' => 'web_development', 'eval_type' => 'manual',
            'criteria' => 'Historical Web Quality', 'weight' => 100, 'max_points' => 100,
        ]);

        $submission = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id, 'rubric_id' => $rubric->id,
            'skill_area' => 'web_development', 'status' => 'graded', 'submitted_at' => now(),
        ]);
        SubmissionFile::create([
            'submission_id' => $submission->id, 'file_name' => 'index.html', 'original_name' => 'index.html',
            'file_path' => 'submissions/hist/index.html', 'file_type' => 'html', 'mime_type' => 'text/html', 'file_size' => 120,
        ]);
        FinalScore::create([
            'submission_id' => $submission->id, 'final_score' => 90, 'max_points' => 100,
            'status' => 'confirmed', 'reviewed_by' => $proctor->id, 'confirmed_at' => now(),
            'is_released' => true, 'released_by' => $proctor->id, 'released_at' => now(),
        ]);

        // OfficialResultService preserves historical completion requirements and released status
        $evaluation = app(OfficialResultService::class)->evaluate($student, $cycle, $exam);
        $this->assertFalse($evaluation['is_released']);
        $this->assertSame([], $evaluation['required_competencies']);
        $this->assertContains('unsupported_competency', $evaluation['blockers']->pluck('code'));
        $this->assertTrue((bool) $submission->finalScore->is_released);
        $this->actingAs($proctor, 'api')->getJson("/api/submissions/{$submission->id}")->assertOk();
    }

    public function test_attendance_check_in_mutations_are_disabled_by_default_while_rosters_remain_active(): void
    {
        $this->assertFalse((bool) config('saras.enable_attendance'));

        $admin = User::create([
            'name' => 'Att Admin', 'email' => 'att-admin@saras.test', 'password' => bcrypt('password123'), 'role' => 'admin',
        ]);
        $proctor = User::create([
            'name' => 'Att Proctor', 'email' => 'att-proctor@saras.test', 'password' => bcrypt('password123'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Att Student', 'email' => 'att-student@saras.test', 'password' => bcrypt('password123'), 'role' => 'student',
        ]);
        $room = Room::create(['name' => 'Lab A1', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Roster Exam', 'code' => 'ROST-1', 'status' => 'active']);
        $assignment = RoomAssignment::create([
            'student_id' => 'ATT-01', 'student_name' => 'Att Student',
            'room_id' => $room->id, 'exam_id' => $exam->id,
            'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
            'seat_number' => 'PC-01', 'attendance_status' => 'pending',
        ]);

        // Both admin and proctor attendance check-in endpoints return 403
        $this->actingAs($admin, 'api')
            ->postJson("/api/admin/room-assignments/{$assignment->id}/check-in", ['attendance_status' => 'present'])
            ->assertForbidden();

        $this->actingAs($proctor, 'api')
            ->postJson("/api/proctor/room-assignments/{$assignment->id}/check-in", ['attendance_status' => 'present'])
            ->assertForbidden();

        // Roster viewing and seat/room records remain fully operational
        $this->actingAs($proctor, 'api')
            ->getJson('/api/proctor/roster')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.seat_number', 'PC-01');
    }
}
