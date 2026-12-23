<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\FinalScore;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class YearFourWebAssessmentFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
        config(['saras.enable_web_dev' => true]);
    }

    public function test_year_four_web_and_spreadsheet_assessment_reaches_explicit_release(): void
    {
        Storage::fake('local');
        Config::set('queue.default', 'database');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake(['*' => Http::response(['error' => 'Ollama offline'], 503)]);

        $admin = $this->user('admin', 'flow-admin@saras.test');
        $proctor = $this->user('proctor', 'flow-proctor@saras.test');
        $student = $this->user('student', 'flow-student@saras.test', '2026-WEB-01');
        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY-WEB-FLOW', 'status' => 'active', 'is_active' => true,
        ]);

        $examId = $this->actingAs($admin, 'api')->postJson('/api/exams', [
            'name' => 'Year 4 Web Assessment',
            'code' => 'WEB-FLOW-TEST',
            'year_level' => '4th Year',
            'revalida_cycle_id' => $cycle->id,
        ])->assertCreated()->assertJsonPath('status', 'draft')->json('id');
        $rubric = Rubric::where('exam_id', $examId)->firstOrFail();
        $this->postJson("/api/exams/{$examId}/activate")->assertStatus(422);

        StudentRevalidaAssignment::create([
            'student_id' => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status' => 'assigned',
            'assigned_by' => $admin->id,
        ]);
        $room = Room::create(['name' => 'Web Lab', 'capacity' => 30]);
        RoomAssignment::create([
            'student_id' => $student->student_id,
            'student_name' => $student->name,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'exam_id' => $examId,
            'room_id' => $room->id,
            'seat_number' => 'PC-01',
        ]);

        // Assigned Proctor approves academic rubric; Admin activates exam
        $this->actingAs($proctor, 'api')->postJson("/api/rubrics/{$rubric->id}/approve")->assertOk();
        $this->actingAs($admin, 'api')->postJson("/api/exams/{$examId}/activate")
            ->assertOk()->assertJsonPath('exam.status', 'active');

        $token = $this->fixtureSessionToken($student, $examId);
        $webId = $this->actingAs($student, 'api')->post('/api/submissions', [
            'session_token' => $token,
            'exam_id' => $examId,
            'skill_area' => 'web_development',
            'files' => [
                UploadedFile::fake()->createWithContent('index.html', '<!doctype html><main><form><input name="title"><button>Save</button></form></main>'),
                UploadedFile::fake()->createWithContent('style.css', 'main { display: grid; } @media (max-width: 600px) { main { display: block; } }'),
                UploadedFile::fake()->createWithContent('app.js', 'document.querySelector("button").addEventListener("click", () => {});'),
                UploadedFile::fake()->createWithContent('save.php', '<?php $title = $_POST["title"] ?? ""; $db = new PDO("sqlite::memory:"); $db->prepare("INSERT INTO tasks(title) VALUES (?)");'),
                UploadedFile::fake()->createWithContent('schema.sql', 'CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL);'),
            ],
        ])->assertCreated()->json('id');

        $xlsx = base_path('tests/Fixtures/Evaluation/SARAS_Spreadsheet_Test01_Correct.xlsx');
        $spreadsheetId = $this->post('/api/submissions', [
            'session_token' => $token,
            'exam_id' => $examId,
            'skill_area' => 'spreadsheet',
            'file' => UploadedFile::fake()->createWithContent('analysis.xlsx', file_get_contents($xlsx)),
        ])->assertCreated()->json('id');

        $this->assertSame(5, Submission::findOrFail($webId)->files()->count());
        $this->assertSame(1, Submission::findOrFail($spreadsheetId)->files()->count());
        $this->assertSame(2, DB::table('jobs')->count());

        foreach ([$webId, $spreadsheetId] as $id) {
            Artisan::call('queue:work', ['--once' => true, '--tries' => 1]);
        }
        $this->assertSame(0, DB::table('jobs')->count());

        // Student sees confidential redacted status before official release
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$webId}/grading-status")
            ->assertOk()
            ->assertJsonPath('status', 'flagged')
            ->assertJsonPath('is_released', false)
            ->assertJsonPath('checks', [])
            ->assertJsonPath('ai', null)
            ->assertJsonPath('final_score', null);

        // Assigned Proctor sees full deterministic checks and unresolved points
        $webStatus = $this->actingAs($proctor, 'api')->getJson("/api/submissions/{$webId}/grading-status")
            ->assertOk()->json();
        $this->assertSame('flagged', $webStatus['status']);
        $this->assertCount(5, $webStatus['checks']);
        $this->assertSame(2, count(array_filter($webStatus['checks'], fn ($check) => $check['evaluation_status'] === 'NEEDS_REVIEW')));
        $this->assertSame(45.0, (float) $webStatus['final_score']['unresolved_points']);
        $this->assertNull($webStatus['final_score']['final_score']);

        $spreadsheetStatus = $this->actingAs($proctor, 'api')->getJson("/api/submissions/{$spreadsheetId}/grading-status")
            ->assertOk()->json();
        $this->assertSame('flagged', $spreadsheetStatus['status']);
        $this->assertGreaterThan(0, (float) $spreadsheetStatus['final_score']['unresolved_points']);

        $summaryUrl = "/api/results/student/{$student->id}/summary?cycle_id={$cycle->id}&exam_id={$examId}";
        $releaseUrl = "/api/proctor/students/{$student->id}/release";
        $this->actingAs($student, 'api')->getJson($summaryUrl)
            ->assertOk()->assertJsonPath('is_released', false)->assertJsonPath('competencies.0.score', null);
        $this->actingAs($proctor, 'api')->postJson($releaseUrl, [
            'cycle_id' => $cycle->id, 'exam_id' => $examId,
        ])->assertStatus(422);

        $webCriteriaPayload = array_map(fn (array $check) => [
            'criterion_id'       => $check['rubric_criterion_id'],
            'awarded_points'     => (float) $check['max_score'],
            'criterion_feedback' => 'Verified web criterion output.',
        ], $webStatus['checks']);

        $this->postJson("/api/proctor/submissions/{$webId}/review", [
            'criterion_scores' => $webCriteriaPayload,
            'proctor_score'    => 100,
            'proctor_feedback' => 'Reviewed PHP request handling and database behavior alongside the source checks.',
            'remark'           => 'Resolved backend and database criteria after checking the submitted project behavior.',
        ])->assertOk();

        $spreadsheetCriteriaPayload = [];
        $remainingPts = 85.0;
        foreach ($spreadsheetStatus['checks'] as $idx => $check) {
            $max = (float) $check['max_score'];
            $pts = $idx === count($spreadsheetStatus['checks']) - 1
                ? max(0.0, min($max, $remainingPts))
                : min($max, $remainingPts);
            $remainingPts = round($remainingPts - $pts, 2);
            $spreadsheetCriteriaPayload[] = [
                'criterion_id'       => $check['rubric_criterion_id'],
                'awarded_points'     => $pts,
                'criterion_feedback' => 'Reviewed workbook criterion.',
            ];
        }

        $this->postJson("/api/proctor/submissions/{$spreadsheetId}/review", [
            'criterion_scores' => $spreadsheetCriteriaPayload,
            'proctor_score'    => 85,
            'proctor_feedback' => 'Workbook reviewed against the assigned spreadsheet task.',
            'remark'           => 'Resolved the qualitative model organization criterion after reviewing the workbook.',
        ])->assertOk();

        $revision = $this->actingAs($proctor, 'api')->putJson("/api/rubrics/{$rubric->id}", [
            'name' => 'Year 4 reviewed rubric',
        ])->assertOk()->assertJsonPath('status', 'draft')->json('id');
        $this->assertNotSame($rubric->id, $revision);
        $this->assertSame('approved', $rubric->fresh()->status);

        $this->postConfirmedRelease($releaseUrl, [
            'cycle_id' => $cycle->id, 'exam_id' => $examId,
        ])->assertOk()->assertJsonPath('released_count', 2);
        $this->actingAs($student, 'api')->getJson($summaryUrl)
            ->assertOk()->assertJsonPath('result_status', 'released')
            ->assertJsonPath('is_released', true);
        $this->assertTrue((bool) FinalScore::where('submission_id', $webId)->firstOrFail()->is_released);
        $this->assertTrue((bool) FinalScore::where('submission_id', $spreadsheetId)->firstOrFail()->is_released);
    }

    private function user(string $role, string $email, ?string $studentId = null): User
    {
        return User::create([
            'name' => ucfirst($role) . ' Flow User',
            'email' => $email,
            'student_id' => $studentId,
            'password' => bcrypt('password123'),
            'role' => $role,
        ]);
    }
}
