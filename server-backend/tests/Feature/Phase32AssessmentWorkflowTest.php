<?php

namespace Tests\Feature;

use App\Jobs\ProcessGradingJob;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Services\DatabaseSandboxService;
use App\Services\Judge0Service;
use App\Services\OllamaService;
use App\Services\ProgrammingSandboxService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase32AssessmentWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_execution_boundaries_stay_closed_when_services_are_configured(): void
    {
        Http::fake(['*' => Http::response(['response' => 'available'], 200)]);
        $this->assertSame('unavailable', app(OllamaService::class)->generate('qwen3:8b', 'Synthetic evidence')['status']);
        $this->assertFalse(app(Judge0Service::class)->execute('print(1)', 'python')['success']);
        $this->assertTrue(app(DatabaseSandboxService::class)->evaluateSubmission(1, 'SELECT 1')['sandbox_offline']);
        $this->assertTrue(app(ProgrammingSandboxService::class)->runTestSuite('python', 'print(1)', [])['sandbox_offline']);
        Http::assertNothingSent();
    }

    public function test_session_is_required_and_upload_retry_preserves_the_original_reference(): void
    {
        Bus::fake([ProcessGradingJob::class]);
        Storage::fake('local');
        [$student, , $exam] = $this->assignExam();
        $this->actingAs($student, 'api');
        $upload = fn (array $headers = []) => $this->post('/api/submissions', [
            'exam_id' => $exam->id,
            'skill_area' => 'programming',
            'file' => UploadedFile::fake()->createWithContent('answer.py', "print(7)\n"),
        ], ['Accept' => 'application/json', ...$headers]);
        $upload()->assertForbidden();
        $this->postJson('/api/assessment-sessions/complete')->assertForbidden();
        $token = $this->postJson('/api/assessment-sessions/start', ['exam_id' => $exam->id])
            ->assertCreated()->json('session.session_token');
        $upload(['X-Assessment-Session-Token' => 'incorrect'])->assertForbidden();
        $headers = ['X-Assessment-Session-Token' => $token];
        $first = $upload($headers)->assertCreated();
        $path = $first->json('files.0.file_path');
        $upload($headers)->assertConflict();
        $this->assertCount(1, Storage::disk('local')->allFiles());
        $this->assertSame("print(7)\n", Storage::disk('local')->get($path));
        $this->assertDatabaseCount('submissions', 1);
        $this->assertDatabaseCount('submission_files', 1);
        $this->postJson('/api/assessment-sessions/complete', [], $headers)->assertOk();
        $upload($headers)->assertForbidden();
    }

    public function test_svg_download_is_an_attachment_and_path_resolution_stays_in_the_submission_directory(): void
    {
        Storage::fake('local');
        [$student, , $exam] = $this->assignExam();
        $submission = Submission::create(['exam_id' => $exam->id, 'skill_area' => 'programming', 'student_id' => $student->id]);
        Storage::disk('local')->put('submissions/evidence.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
        $file = SubmissionFile::create([
            'submission_id' => $submission->id, 'file_path' => 'submissions/evidence.svg',
            'original_name' => 'evidence.svg', 'file_type' => 'svg', 'file_size' => 50,
        ]);
        $url = "/api/submissions/{$submission->id}/files/{$file->id}?preview=1";
        $this->actingAs($student, 'api')->get($url)->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Content-Type', 'application/octet-stream')
            ->assertDownload('evidence.svg');
        $file->update(['file_path' => 'submissions/../fixture.svg']);
        $this->get($url)->assertNotFound();
    }

    public function test_a_stale_review_revision_cannot_overwrite_the_first_adjudication(): void
    {
        [$student, $proctor, $exam] = $this->assignExam();
        $rubric = Rubric::create(['exam_id' => $exam->id, 'name' => 'Fixture rubric', 'created_by' => $proctor->id, 'status' => 'approved', 'version' => 1]);
        $criterion = $rubric->criteria()->create([
            'skill_type' => 'programming', 'criteria' => 'Fixture criterion',
            'max_points' => 10, 'weight' => 100, 'eval_type' => 'manual',
        ]);
        $submission = Submission::create([
            'exam_id' => $exam->id, 'skill_area' => 'programming', 'student_id' => $student->id,
            'rubric_id' => $rubric->id, 'rubric_version' => 1, 'status' => 'flagged', 'submitted_at' => now(),
        ]);
        SubmissionFile::create([
            'submission_id' => $submission->id, 'file_path' => 'submissions/answer.py',
            'original_name' => 'answer.py', 'file_type' => 'py', 'file_size' => 10,
        ]);
        SubmissionCriterionScore::create([
            'submission_id' => $submission->id, 'rubric_id' => $rubric->id, 'rubric_criterion_id' => $criterion->id,
            'criterion_name' => 'Fixture criterion', 'category' => 'Programming', 'max_points' => 10,
        ]);
        $revision = $this->actingAs($proctor, 'api')->getJson("/api/proctor/submissions/{$submission->id}/review")
            ->assertOk()->json('review_revision');
        $request = fn (int $score) => $this->postJson("/api/submissions/{$submission->id}/confirm-score", [
            'review_revision' => $revision,
            'criteria_scores' => [['criterion_id' => $criterion->id, 'awarded_points' => $score]],
            'remark' => 'Synthetic evaluator observation',
        ]);
        $request(6)->assertOk()->assertJsonPath('final_score.final_score', 6);
        $request(7)->assertConflict();
        $this->assertDatabaseCount('score_adjustment_histories', 1);
        $this->assertSame(6.0, (float) $submission->finalScore()->value('final_score'));
    }

    private function assignExam(): array
    {
        $student = User::factory()->create(['role' => 'student', 'student_id' => 'FIXTURE-32']);
        $proctor = User::factory()->create(['role' => 'proctor']);
        $exam = Exam::create(['name' => 'Fixture exam', 'code' => 'FIXTURE-32', 'status' => 'active', 'deadline' => now()->addHour()]);
        ExamSkill::create(['exam_id' => $exam->id, 'skill_type' => 'programming', 'enabled' => true]);
        $room = Room::create(['name' => 'Fixture Lab', 'capacity' => 10]);
        RoomAssignment::create([
            'exam_id' => $exam->id, 'room_id' => $room->id, 'student_id' => $student->student_id,
            'student_name' => 'Fixture Student', 'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
        ]);

        return [$student, $proctor, $exam];
    }
}
