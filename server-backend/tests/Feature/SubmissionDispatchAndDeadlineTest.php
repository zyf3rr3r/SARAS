<?php

namespace Tests\Feature;

use App\Jobs\ProcessGradingJob;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SubmissionDispatchAndDeadlineTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_upload_auto_dispatches_grading_and_blocks_privileged_grade_endpoint(): void
    {
        Storage::fake('local');
        Config::set('queue.default', 'database');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake(['*' => Http::response(['error' => 'Ollama offline'], 503)]);

        $ctx = $this->createContext();
        $docxPath = base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx');
        $upload = new UploadedFile($docxPath, 'report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $resp = $this->actingAs($ctx['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($ctx['student'], $ctx['exam']->id),
            'exam_id'    => $ctx['exam']->id,
            'skill_area' => 'word',
            'file'       => $upload,
        ])->assertCreated()
          ->assertJsonPath('status', 'queued');

        $submissionId = $resp->json('id');
        $this->assertSame(1, DB::table('jobs')->count());
        $this->actingAs($ctx['student'], 'api')->getJson('/api/system/health')->assertForbidden();
        config(['saras.allow_synthetic_ai_inference' => false]);
        $this->actingAs($ctx['proctor'], 'api')->getJson('/api/system/health')
            ->assertOk()->assertJsonPath('grading.pending', 1)->assertJsonPath('grading.failed', 0);

        // Student remains blocked from privileged grading endpoint
        $this->actingAs($ctx['student'], 'api')
            ->postJson("/api/submissions/{$submissionId}/grade")
            ->assertForbidden();

        // Duplicate upload while queued returns 409 Conflict
        $dupUpload = new UploadedFile($docxPath, 'report2.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);
        $this->actingAs($ctx['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($ctx['student'], $ctx['exam']->id),
            'exam_id'    => $ctx['exam']->id,
            'skill_area' => 'word',
            'file'       => $dupUpload,
        ])->assertStatus(409);

        // Worker runs and evaluates to flagged/provisional
        Artisan::call('queue:work', ['--once' => true, '--tries' => 1]);
        $this->assertSame(0, DB::table('jobs')->count());
        $this->assertContains(Submission::findOrFail($submissionId)->status, ['provisional', 'flagged']);
    }

    public function test_expired_exam_deadline_rejects_upload_without_creating_submission_or_orphaned_files(): void
    {
        Storage::fake('local');
        $ctx = $this->createContext(now()->subMinute());
        $docxPath = base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx');
        $upload = new UploadedFile($docxPath, 'late.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $this->actingAs($ctx['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($ctx['student'], $ctx['exam']->id),
            'exam_id'    => $ctx['exam']->id,
            'skill_area' => 'word',
            'file'       => $upload,
        ])->assertStatus(422);

        $this->assertDatabaseCount('submissions', 0);
        $this->assertDatabaseCount('submission_files', 0);
        $this->assertCount(0, Storage::disk('local')->allFiles());
    }

    public function test_worker_failure_keeps_the_original_file_and_recovers_once_without_exposing_a_score(): void
    {
        Storage::fake('local');
        Bus::fake([ProcessGradingJob::class]);
        $ctx = $this->createContext();
        $fixture = base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx');
        $response = $this->actingAs($ctx['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($ctx['student'], $ctx['exam']->id),
            'exam_id' => $ctx['exam']->id,
            'skill_area' => 'word',
            'file' => new UploadedFile($fixture, 'answer.docx', null, null, true),
        ])->assertCreated();
        $id = $response->json('id');
        $job = new ProcessGradingJob($id);
        $job->failed(new \RuntimeException('Simulated worker interruption'));
        $this->getJson("/api/submissions/{$id}")
            ->assertOk()->assertJsonPath('status', 'grading_failed')
            ->assertJsonPath('files.0.original_name', 'answer.docx')
            ->assertJsonPath('final_score', null)
            ->assertJsonPath('is_officially_released', false);
        $this->assertDatabaseHas('audit_logs', ['action' => 'grading_failed', 'resource_id' => $id]);

        $this->travel(15)->minutes();
        Bus::fake([ProcessGradingJob::class]);
        $this->artisan('saras:recover-stranded-submissions', ['--minutes' => 10])->assertSuccessful();
        $this->artisan('saras:recover-stranded-submissions', ['--minutes' => 10])->assertSuccessful();
        Bus::assertDispatchedTimes(ProcessGradingJob::class, 1);
        $this->assertDatabaseHas('submissions', ['id' => $id, 'status' => 'queued']);
        $this->assertDatabaseCount('submission_files', 1);
        $this->assertSame(file_get_contents($fixture), Storage::disk('local')->get($response->json('files.0.file_path')));
    }

    public function test_stranded_and_failed_submissions_are_recovered_by_artisan_command(): void
    {
        Storage::fake('local');
        Bus::fake();

        $ctx = $this->createContext();
        $failedSub = Submission::create([
            'student_id'   => $ctx['student']->id,
            'exam_id'      => $ctx['exam']->id,
            'skill_area'   => 'word',
            'status'       => 'grading_failed',
            'submitted_at' => now()->subMinutes(15),
        ]);

        \App\Models\SubmissionFile::create([
            'submission_id' => $failedSub->id, 'file_path' => 'submissions/fixture.docx',
            'original_name' => 'fixture.docx', 'file_type' => 'docx', 'file_size' => 30,
        ]);
        $this->artisan('saras:recover-stranded-submissions', ['--minutes' => 10])
            ->assertExitCode(0);

        $this->assertSame('queued', $failedSub->fresh()->status);
        Bus::assertDispatched(ProcessGradingJob::class, fn ($job) => $job->submissionId === $failedSub->id);
    }

    private function createContext(?\Carbon\Carbon $deadline = null): array
    {
        $admin = User::create([
            'name'     => 'Admin User',
            'email'    => 'admin-dispatch@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'admin',
        ]);
        $proctor = User::create([
            'name'     => 'Proctor User',
            'email'    => 'proctor-dispatch@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'proctor',
        ]);
        $student = User::create([
            'name'       => 'Student User',
            'email'      => 'student-dispatch@saras.test',
            'student_id' => '2026-DISP-01',
            'password'   => Hash::make('password123'),
            'role'       => 'student',
        ]);
        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY-DISP-' . uniqid(),
            'status'            => 'active',
            'is_active'         => true,
        ]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name'              => 'Dispatch Test Exam',
            'code'              => 'DISP-' . uniqid(),
            'status'            => 'active',
            'deadline'          => $deadline ?? now()->addHour(),
            'created_by'        => $admin->id,
        ]);
        ExamSkill::create([
            'exam_id'    => $exam->id,
            'skill_type' => 'word',
            'enabled'    => true,
        ]);
        StudentRevalidaAssignment::create([
            'student_id'        => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status'            => 'assigned',
            'assigned_by'       => $admin->id,
        ]);
        $room = Room::create(['name' => 'Lab D1', 'capacity' => 30]);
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
}
