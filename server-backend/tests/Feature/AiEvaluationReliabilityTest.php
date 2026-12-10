<?php

namespace Tests\Feature;

use App\Jobs\ProcessGradingJob;
use App\Models\AiAssessment;
use App\Models\AuditLog;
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
use App\Services\OllamaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AiEvaluationReliabilityTest extends TestCase
{
    use RefreshDatabase;

    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    private function createScope(string $code = 'AI-TEST', string $skill = 'word'): array
    {
        $admin = User::create([
            'name'       => 'Admin Tester',
            'email'      => "admin-{$code}@saras.test",
            'password'   => bcrypt('password123'),
            'role'       => 'admin',
            'student_id' => null,
        ]);

        $proctor = User::create([
            'name'       => 'Proctor Tester',
            'email'      => "proctor-{$code}@saras.test",
            'password'   => bcrypt('password123'),
            'role'       => 'proctor',
            'student_id' => null,
        ]);

        $student = User::create([
            'name'       => 'Student Tester',
            'email'      => "student-{$code}@saras.test",
            'password'   => bcrypt('password123'),
            'role'       => 'student',
            'student_id' => "STU-{$code}",
        ]);

        $cycle = RevalidaCycle::create([
            'school_year_label' => "2026-{$code}",
            'status'            => 'active',
            'is_active'         => true,
        ]);

        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'name'              => "Exam {$code}",
            'code'              => "EX-{$code}",
            'status'            => 'active',
            'created_by'        => $admin->id,
        ]);

        $examSkill = ExamSkill::create([
            'exam_id'          => $exam->id,
            'skill_type'       => $skill,
            'task_description' => "Task for {$skill}",
            'enabled'          => true,
        ]);

        StudentRevalidaAssignment::create([
            'student_id'        => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status'            => 'assigned',
            'assigned_by'       => $admin->id,
        ]);

        $room = Room::create(['name' => "Room {$code}", 'capacity' => 30]);
        RoomAssignment::create([
            'student_id'      => $student->student_id,
            'student_name'    => $student->name,
            'exam_id'         => $exam->id,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'room_id'         => $room->id,
            'seat_number'     => 'PC-01',
        ]);

        return compact('admin', 'proctor', 'student', 'cycle', 'exam', 'examSkill');
    }

    public function test_validate_evidence_response_accepts_valid_json_schema(): void
    {
        $ollama = app(OllamaService::class);
        $raw = json_encode([
            'justification' => 'All sections conform to technical specification.',
            'feedback'      => 'Outstanding execution with verified heading structure.',
        ]);

        $res = $ollama->validateEvidenceResponse($raw, []);
        $this->assertTrue($res['valid']);
        $this->assertSame('All sections conform to technical specification.', $res['justification']);
        $this->assertSame('Outstanding execution with verified heading structure.', $res['feedback']);
    }

    public function test_validate_evidence_response_rejects_missing_required_fields(): void
    {
        $ollama = app(OllamaService::class);
        $raw = json_encode([
            'justification' => 'Only justification provided',
        ]);

        $res = $ollama->validateEvidenceResponse($raw, []);
        $this->assertFalse($res['valid']);
        $this->assertStringContainsString('must contain non-empty string fields', $res['error']);
    }

    public function test_validate_evidence_response_rejects_unexpected_extra_fields(): void
    {
        $ollama = app(OllamaService::class);
        $raw = json_encode([
            'justification' => 'Valid text',
            'feedback'      => 'Valid feedback',
            'hallucinated'  => 'Illegal extra property',
        ]);

        $res = $ollama->validateEvidenceResponse($raw, []);
        $this->assertFalse($res['valid']);
        $this->assertStringContainsString('unexpected fields', $res['error']);
    }

    public function test_validate_evidence_response_filters_unknown_criterion_proposal(): void
    {
        $ollama = app(OllamaService::class);
        $qualitativeCriteria = [
            ['criterion_code' => 'WP-QUAL-01', 'ai_max_points' => 5.0, 'max_score' => 5.0],
        ];

        $raw = json_encode([
            'justification'       => 'Valid justification',
            'feedback'            => 'Valid feedback',
            'criterion_proposals' => [
                'WP-UNKNOWN-99' => [
                    'proposed_score' => 4.0,
                    'rationale'      => 'Fabricated score for unknown criterion',
                ],
                'WP-QUAL-01' => [
                    'proposed_score' => 4.0,
                    'rationale'      => 'Valid qualitative proposal',
                ],
            ],
        ]);

        $res = $ollama->validateEvidenceResponse($raw, $qualitativeCriteria);
        $this->assertTrue($res['valid']);
        $this->assertArrayNotHasKey('WP-UNKNOWN-99', $res['criterion_proposals']);
        $this->assertArrayHasKey('WP-QUAL-01', $res['criterion_proposals']);
    }

    public function test_validate_evidence_response_filters_out_of_bounds_proposed_score(): void
    {
        $ollama = app(OllamaService::class);
        $qualitativeCriteria = [
            ['criterion_code' => 'WP-QUAL-01', 'ai_max_points' => 5.0, 'max_score' => 5.0],
        ];

        // Score 7.5 exceeds 5.0 maximum
        $raw = json_encode([
            'justification'       => 'Valid justification',
            'feedback'            => 'Valid feedback',
            'criterion_proposals' => [
                'WP-QUAL-01' => [
                    'proposed_score' => 7.5,
                    'rationale'      => 'Exceeded allowed rubric ceiling',
                ],
            ],
        ]);

        $res = $ollama->validateEvidenceResponse($raw, $qualitativeCriteria);
        $this->assertTrue($res['valid']);
        $this->assertArrayNotHasKey('WP-QUAL-01', $res['criterion_proposals']);
    }

    public function test_validate_evidence_response_rejects_missing_proposal_rationale(): void
    {
        $ollama = app(OllamaService::class);
        $qualitativeCriteria = [
            ['criterion_code' => 'WP-QUAL-01', 'ai_max_points' => 5.0, 'max_score' => 5.0],
        ];

        $raw = json_encode([
            'justification'       => 'Valid justification',
            'feedback'            => 'Valid feedback',
            'criterion_proposals' => [
                'WP-QUAL-01' => [
                    'proposed_score' => 4.0,
                    'rationale'      => '',
                ],
            ],
        ]);

        $res = $ollama->validateEvidenceResponse($raw, $qualitativeCriteria);
        $this->assertFalse($res['valid']);
        $this->assertStringContainsString('requires a non-empty string rationale', $res['error']);
    }

    public function test_evaluation_pipeline_offline_ai_marks_status_unavailable_and_zero_fabricated_scores(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response(['error' => 'Connection refused'], 503),
        ]);

        $scope = $this->createScope('OFFLINE-AI', 'word');
        $rubric = Rubric::create([
            'exam_id'       => $scope['exam']->id,
            'created_by'    => $scope['admin']->id,
            'version'       => 1,
            'name'          => 'Word Rubric',
            'competency'    => 'word',
            'status'        => 'approved',
            'total_score'   => 10.0,
            'passing_score' => 7.0,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'word',
            'criterion_code' => 'WP-01',
            'criteria'       => 'Document Title',
            'eval_type'      => 'deterministic',
            'max_points'     => 10.0,
            'rule_config'    => ['check' => 'document_title', 'require_title' => true],
            'sort_order'     => 1,
        ]);

        $fixturePath = base_path('tests/Fixtures/Evaluation/SARAS_Test07_Complete.docx');
        $uploaded = new UploadedFile($fixturePath, 'SARAS_Test07_Complete.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $uploadResp = $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $uploaded,
        ])->assertCreated();

        $submissionId = $uploadResp->json('id');
        $orchestrator = app(EvaluationOrchestratorService::class);
        $sub = Submission::findOrFail($submissionId);

        $result = $orchestrator->evaluateSubmission($sub, $scope['admin']->id);

        $this->assertContains($result['ai']->status, ['unavailable', 'failed']);
        $this->assertNull($result['ai']->score);
        $this->assertSame(10.0, (float) $result['final_score']->awarded_points);
        $this->assertSame(10.0, (float) $result['final_score']->max_points);
        $this->assertSame(0.0, (float) $result['final_score']->unresolved_points);
        $this->assertSame(100.0, (float) $result['final_score']->percentage_score);
    }

    public function test_hybrid_criterion_evaluates_deterministic_subtotal_and_bounds_ai_proposal(): void
    {
        Storage::fake('local');

        // AI proposes 3.5 out of 5.0 qualitative points
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => json_encode([
                    'justification'       => 'Code is structured with clean variable naming.',
                    'feedback'            => 'Maintain standard docstrings for clarity.',
                    'criterion_proposals' => [
                        'P-HYB-01' => [
                            'proposed_score' => 3.5,
                            'rationale'      => 'Clear modular separation with readable naming conventions.',
                        ],
                    ],
                ]),
                'total_duration' => 250_000_000,
            ], 200),
        ]);

        $scope = $this->createScope('HYBRID-AI', 'programming');
        $rubric = Rubric::create([
            'exam_id'       => $scope['exam']->id,
            'created_by'    => $scope['admin']->id,
            'version'       => 1,
            'name'          => 'Hybrid Rubric',
            'competency'    => 'programming',
            'status'        => 'approved',
            'total_score'   => 10.0,
            'passing_score' => 7.0,
        ]);

        // Max 10.0: deterministic portion = 5.0 (AST syntax/naming), AI portion = 5.0
        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'programming',
            'criterion_code' => 'P-HYB-01',
            'criteria'       => 'Code Quality & Structure',
            'eval_type'      => 'hybrid',
            'max_points'     => 10.0,
            'rule_config'    => [
                'check'                => 'syntax_and_style',
                'deterministic_points' => 5.0,
                'expected_status'      => 'MET',
            ],
            'sort_order'     => 1,
        ]);

        $tmpFile = tempnam(sys_get_temp_dir(), 'saras_hybrid_') . '.py';
        file_put_contents($tmpFile, "def count_even(numbers):\n    return sum(1 for n in numbers if n % 2 == 0)\n");
        $this->tempFiles[] = $tmpFile;

        $uploaded = new UploadedFile($tmpFile, 'solution.py', 'text/x-python', null, true);
        $uploadResp = $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'programming',
            'file'       => $uploaded,
        ])->assertCreated();

        $submissionId = $uploadResp->json('id');
        $orchestrator = app(EvaluationOrchestratorService::class);
        $sub = Submission::findOrFail($submissionId);

        $result = $orchestrator->evaluateSubmission($sub, $scope['admin']->id);

        $check = DeterministicCheck::where('submission_id', $submissionId)->first();
        $this->assertSame('hybrid', $check->eval_type);
        // Objective 5.0 + AI proposed 3.5 = 8.5
        $this->assertSame(8.5, (float) $check->score);
        $this->assertSame(3.5, (float) $check->ai_recommended_score);
        $this->assertSame(8.5, (float) $result['final_score']->awarded_points);
        $this->assertSame(10.0, (float) $result['final_score']->max_points);
        $this->assertSame(85.0, (float) $result['final_score']->percentage_score);
    }

    public function test_queue_job_skips_already_confirmed_or_released_submissions(): void
    {
        Storage::fake('local');
        $scope = $this->createScope('IDEMP-JOB', 'word');

        $sub = Submission::create([
            'student_id'   => $scope['student']->id,
            'exam_id'      => $scope['exam']->id,
            'skill_area'   => 'word',
            'status'       => 'official_released',
            'submitted_at' => now(),
        ]);

        FinalScore::create([
            'submission_id'    => $sub->id,
            'awarded_points'   => 14.0,
            'max_points'       => 20.0,
            'final_score'      => 14.0,
            'percentage_score' => 70.0,
            'status'           => 'confirmed',
        ]);

        $job = new ProcessGradingJob($sub->id);
        $orchestrator = app(EvaluationOrchestratorService::class);

        $job->handle($orchestrator);

        // Assert submission status was NOT overwritten to checking/checked
        $this->assertSame('official_released', $sub->fresh()->status);
        $this->assertSame(14.0, (float) $sub->fresh()->finalScore->awarded_points);
        $this->assertSame('confirmed', $sub->fresh()->finalScore->status);
    }

    public function test_telemetry_captures_duration_breakdown(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => json_encode([
                    'justification' => 'Execution confirmed.',
                    'feedback'      => 'Clean document layout.',
                ]),
                'total_duration' => 120_000_000,
            ], 200),
        ]);

        $scope = $this->createScope('TELEM-TEST', 'word');
        $rubric = Rubric::create([
            'exam_id'       => $scope['exam']->id,
            'created_by'    => $scope['admin']->id,
            'version'       => 1,
            'name'          => 'Word Rubric',
            'competency'    => 'word',
            'status'        => 'approved',
            'total_score'   => 10.0,
            'passing_score' => 7.0,
        ]);

        RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'word',
            'criterion_code' => 'WP-01',
            'criteria'       => 'Document Title',
            'eval_type'      => 'deterministic',
            'max_points'     => 10.0,
            'rule_config'    => ['check' => 'document_title', 'require_title' => true],
            'sort_order'     => 1,
        ]);

        $fixturePath = base_path('tests/Fixtures/Evaluation/SARAS_Test07_Complete.docx');
        $uploaded = new UploadedFile($fixturePath, 'SARAS_Test07_Complete.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $uploadResp = $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $uploaded,
        ])->assertCreated();

        $submissionId = $uploadResp->json('id');
        $orchestrator = app(EvaluationOrchestratorService::class);
        $sub = Submission::findOrFail($submissionId);

        $result = $orchestrator->evaluateSubmission($sub, $scope['admin']->id);

        $telemetry = $result['telemetry'];
        $this->assertArrayHasKey('extraction_ms', $telemetry);
        $this->assertArrayHasKey('deterministic_ms', $telemetry);
        $this->assertArrayHasKey('ai_inference_ms', $telemetry);
        $this->assertArrayHasKey('persistence_ms', $telemetry);
        $this->assertArrayHasKey('total_duration_ms', $telemetry);
        $this->assertGreaterThan(0.0, $telemetry['total_duration_ms']);
    }
}
