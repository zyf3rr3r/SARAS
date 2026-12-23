<?php

namespace Tests\Feature;

use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\DeterministicCheck;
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
use App\Services\EvaluationOrchestratorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EvaluationOrchestratorMilestone1Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    public function test_deterministic_criteria_calculate_authoritative_raw_and_percentage_scores_without_llm_math(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response'       => json_encode([
                    'justification' => 'Four of six deterministic criteria were met; Objectives and Consistent font were not met.',
                    'feedback'      => 'Add a standalone Objectives section and use a single body font throughout the document.',
                ]),
                'total_duration' => 17_500_000_000,
            ], 200),
        ]);

        $scope = $this->createAssessmentScope('WP-DET', 'word');
        $rubric = Rubric::create([
            'exam_id'    => $scope['exam']->id,
            'created_by' => $scope['admin']->id,
            'version'    => 1,
            'name'       => 'WP-02 Reference Rubric',
        ]);

        $criteriaDefs = [
            ['WP-02-01', 'Document title', 4, 'MET'],
            ['WP-02-02', 'Introduction', 3, 'MET'],
            ['WP-02-03', 'Objectives', 3, 'NOT_MET'],
            ['WP-02-04', 'Conclusion', 4, 'MET'],
            ['WP-02-05', 'Consistent font', 3, 'NOT_MET'],
            ['WP-02-06', 'Page-number field', 3, 'MET'],
        ];

        foreach ($criteriaDefs as $idx => [$code, $label, $max, $status]) {
            RubricCriterion::create([
                'rubric_id'      => $rubric->id,
                'criterion_code' => $code,
                'skill_type'     => 'word',
                'eval_type'      => 'deterministic',
                'criteria'       => $label,
                'max_points'     => $max,
                'weight'         => 1,
                'sort_order'     => $idx + 1,
                'rule_config'    => ['check' => 'fixture_status', 'expected_status' => $status],
            ]);
        }

        $submission = $this->createSubmissionWithFile($scope, 'word', 'sample.docx');
        $orchestrator = app(EvaluationOrchestratorService::class);
        $result = $orchestrator->evaluateSubmission($submission, $scope['proctor']->id);

        /** @var FinalScore $finalScore */
        $finalScore = $result['final_score']->fresh();
        /** @var AiAssessment $ai */
        $ai = $result['ai']->fresh();

        $this->assertSame(14.0, $finalScore->awarded_points);
        $this->assertSame(20.0, $finalScore->max_points);
        $this->assertSame(0.0, $finalScore->unresolved_points);
        $this->assertSame(70.0, $finalScore->percentage_score);
        $this->assertSame(14.0, $finalScore->final_score);
        $this->assertSame('provisional', $finalScore->status);
        $this->assertSame('provisional', $result['submission']->status);

        $this->assertSame('completed', $ai->status);
        $this->assertSame(config('services.ollama.model'), $ai->model_used);
        $this->assertSame('qwen3:8b', $ai->model_used);
        $this->assertSame(17500, $ai->duration_ms);
        $this->assertStringContainsString('Objectives', (string) $ai->justification);
    }

    public function test_ollama_unavailability_preserves_deterministic_scores_and_never_fabricates_heuristic_grades(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response(['error' => 'Service unavailable'], 503),
        ]);

        $scope = $this->createAssessmentScope('WP-OFFLINE', 'word');
        $rubric = Rubric::create([
            'exam_id'    => $scope['exam']->id,
            'created_by' => $scope['admin']->id,
            'version'    => 1,
            'name'       => 'WP Offline Rubric',
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'WP-01',
            'skill_type'     => 'word',
            'eval_type'      => 'deterministic',
            'criteria'       => 'Title and structure',
            'max_points'     => 10,
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'fixture_status', 'expected_status' => 'MET'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'WP-02',
            'skill_type'     => 'word',
            'eval_type'      => 'ai',
            'criteria'       => 'Qualitative clarity',
            'max_points'     => 10,
            'sort_order'     => 2,
            'rule_config'    => ['check' => 'qualitative'],
        ]);

        $submission = $this->createSubmissionWithFile($scope, 'word', 'offline.docx');
        $orchestrator = app(EvaluationOrchestratorService::class);
        $result = $orchestrator->evaluateSubmission($submission, $scope['proctor']->id);

        $finalScore = $result['final_score']->fresh();
        $ai = $result['ai']->fresh();

        $this->assertSame('failed', $ai->status);
        $this->assertNull($ai->score);
        $this->assertNull($ai->feedback);
        $this->assertNull($ai->justification);

        $this->assertSame(10.0, $finalScore->awarded_points);
        $this->assertSame(20.0, $finalScore->max_points);
        $this->assertSame(10.0, $finalScore->unresolved_points);
        $this->assertNull($finalScore->final_score);
        $this->assertNull($finalScore->percentage_score);
        $this->assertSame('flagged', $result['submission']->status);
    }

    public function test_hybrid_and_ai_criteria_enforce_strict_bounds_and_never_alter_deterministic_criteria(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => json_encode([
                    'justification'       => 'Objective checks verified; qualitative portion evaluated.',
                    'feedback'            => 'Expand your conclusion discussion.',
                    'criterion_proposals' => [
                        // Attempt to overwrite deterministic criterion (must be ignored)
                        'DET-01' => ['proposed_score' => 0, 'rationale' => 'Should be ignored'],
                        // Valid bounded AI criterion (max 5)
                        'AI-01'  => ['proposed_score' => 4, 'rationale' => 'Clear explanation'],
                        // Out-of-bounds hybrid AI portion (ai_max is 3, model proposes 99 -> must be rejected and remain NEEDS_REVIEW)
                        'HYB-01' => ['proposed_score' => 99, 'rationale' => 'Invalid out-of-bounds score'],
                    ],
                ]),
                'total_duration' => 12_000_000_000,
            ], 200),
        ]);

        $scope = $this->createAssessmentScope('HYBRID-BOUNDS', 'word');
        $rubric = Rubric::create([
            'exam_id'    => $scope['exam']->id,
            'created_by' => $scope['admin']->id,
            'version'    => 1,
            'name'       => 'Hybrid Bounds Rubric',
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'DET-01',
            'skill_type'     => 'word',
            'eval_type'      => 'deterministic',
            'criteria'       => 'Objective section',
            'max_points'     => 10,
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'fixture_status', 'expected_status' => 'MET'],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'AI-01',
            'skill_type'     => 'word',
            'eval_type'      => 'ai',
            'criteria'       => 'Writing quality',
            'max_points'     => 5,
            'sort_order'     => 2,
            'rule_config'    => [],
        ]);
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'HYB-01',
            'skill_type'     => 'word',
            'eval_type'      => 'hybrid',
            'criteria'       => 'Conclusion structure and depth',
            'max_points'     => 5,
            'sort_order'     => 3,
            'rule_config'    => [
                'deterministic_points' => 2,
                'expected_status'      => 'MET',
            ],
        ]);

        $submission = $this->createSubmissionWithFile($scope, 'word', 'hybrid.docx');
        $orchestrator = app(EvaluationOrchestratorService::class);
        $orchestrator->evaluateSubmission($submission, $scope['proctor']->id);

        $checks = DeterministicCheck::where('submission_id', $submission->id)->get()->keyBy('criterion_code');
        $this->assertSame(10.0, $checks['DET-01']->score);
        $this->assertSame('MET', $checks['DET-01']->evaluation_status);

        $this->assertSame(4.0, $checks['AI-01']->score);
        $this->assertSame(4.0, $checks['AI-01']->ai_recommended_score);
        $this->assertSame('PARTIAL', $checks['AI-01']->evaluation_status);

        // Out-of-bounds proposal on HYB-01 was rejected, leaving HYB-01 in NEEDS_REVIEW
        $this->assertNull($checks['HYB-01']->score);
        $this->assertSame('NEEDS_REVIEW', $checks['HYB-01']->evaluation_status);

        $finalScore = FinalScore::where('submission_id', $submission->id)->first();
        $this->assertSame(14.0, $finalScore->awarded_points);
        $this->assertSame(20.0, $finalScore->max_points);
        $this->assertSame(5.0, $finalScore->unresolved_points);
    }

    public function test_unresolved_criteria_prevent_premature_confirmation_and_release_until_proctor_adjudicates(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response(['error' => 'Offline'], 503),
        ]);

        $scope = $this->createAssessmentScope('UNRESOLVED-GATE', 'word');
        $rubric = Rubric::create([
            'exam_id'    => $scope['exam']->id,
            'created_by' => $scope['admin']->id,
            'version'    => 1,
            'name'       => 'Needs Review Rubric',
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'criterion_code' => 'WP-FONT',
            'skill_type'     => 'word',
            'eval_type'      => 'deterministic',
            'criteria'       => 'Body font consistency',
            'max_points'     => 20,
            'sort_order'     => 1,
            'rule_config'    => ['check' => 'fixture_status', 'expected_status' => 'NEEDS_REVIEW'],
        ]);

        $submission = $this->createSubmissionWithFile($scope, 'word', 'ambiguous.docx');
        app(EvaluationOrchestratorService::class)->evaluateSubmission($submission, $scope['proctor']->id);

        // Attempt to confirm without explicit score or remark must fail with 422
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/submissions/{$submission->id}/confirm-score", [])
            ->assertStatus(422);

        // Attempt to release official results while unresolved must fail with 422
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/students/{$scope['student']->id}/release", [
                'cycle_id' => $scope['cycle']->id,
                'exam_id'  => $scope['exam']->id,
            ])
            ->assertStatus(422);

        // Proctor adjudicates with explicit score and mandatory remark
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/submissions/{$submission->id}/confirm-score", [
                'faculty_score' => 17,
                'feedback'      => 'Inspected OOXML styles manually; body font is consistent.',
                'remark'        => 'Adjudicated NEEDS_REVIEW font criterion after manual inspection.',
            ])
            ->assertOk()
            ->assertJsonPath('final_score.unresolved_points', 0)
            ->assertJsonPath('final_score.awarded_points', 17)
            ->assertJsonPath('final_score.percentage_score', 85);

        // Official release now succeeds
        $this->actingAs($scope['proctor'], 'api')
            ->postConfirmedRelease("/api/proctor/students/{$scope['student']->id}/release", [
                'cycle_id' => $scope['cycle']->id,
                'exam_id'  => $scope['exam']->id,
            ])
            ->assertOk()
            ->assertJsonPath('released_count', 1);
    }

    public function test_start_grading_dispatches_job_to_queue_instead_of_blocking_sync(): void
    {
        Storage::fake('local');
        Queue::fake();
        $scope = $this->createAssessmentScope('ASYNC-QUEUE', 'word');
        $submission = $this->createSubmissionWithFile($scope, 'word', 'queued.docx');

        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/submissions/{$submission->id}/grade")
            ->assertStatus(202)
            ->assertJsonPath('status', 'queued');

        Queue::assertPushed(ProcessGradingJob::class, fn (ProcessGradingJob $job) => $job->submissionId === $submission->id);
    }

    private function createAssessmentScope(string $suffix, string $skill): array
    {
        $admin = User::create([
            'name'     => 'Admin ' . $suffix,
            'email'    => strtolower($suffix) . '-admin@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'admin',
        ]);
        $proctor = User::create([
            'name'     => 'Proctor ' . $suffix,
            'email'    => strtolower($suffix) . '-proctor@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'proctor',
        ]);
        $student = User::create([
            'name'       => 'Student ' . $suffix,
            'email'      => strtolower($suffix) . '-student@saras.test',
            'student_id' => 'STU-' . $suffix,
            'password'   => Hash::make('password123'),
            'role'       => 'student',
        ]);

        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY-' . $suffix,
            'status'            => 'active',
            'is_active'         => true,
        ]);

        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name'              => 'Exam ' . $suffix,
            'code'              => 'EX-' . $suffix,
            'status'            => 'active',
            'created_by'        => $admin->id,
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

    private function createSubmissionWithFile(array $scope, string $skill, string $fileName): Submission
    {
        $submission = Submission::create([
            'student_id'   => $scope['student']->id,
            'exam_id'      => $scope['exam']->id,
            'skill_area'   => $skill,
            'status'       => 'submitted',
            'submitted_at' => now(),
        ]);

        $relativePath = "submissions/{$submission->id}/{$fileName}";
        Storage::disk('local')->put($relativePath, 'fixture-bytes');

        SubmissionFile::create([
            'submission_id'    => $submission->id,
            'file_type'        => pathinfo($fileName, PATHINFO_EXTENSION),
            'file_path'        => $relativePath,
            'original_name'    => $fileName,
            'file_size'        => 13,
            'mime_type'        => 'application/octet-stream',
            'file_hash_sha256' => hash('sha256', 'fixture-bytes'),
        ]);

        return $submission;
    }
}
