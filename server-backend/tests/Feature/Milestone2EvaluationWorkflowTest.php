<?php

namespace Tests\Feature;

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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

class Milestone2EvaluationWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    public function test_missing_rubric_criteria_marks_submission_unresolved_and_queue_worker_processes_job(): void
    {
        Storage::fake('local');
        Config::set('queue.default', 'database');

        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response(['error' => 'Ollama offline'], 503),
        ]);

        $scope = $this->createScope('NO-RUBRIC-QUEUE', 'word');
        $fixturePath = base_path('tests/Fixtures/Evaluation/SARAS_Test07_Complete.docx');
        $uploaded = new UploadedFile($fixturePath, 'SARAS_Test07_Complete.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $uploadResp = $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $uploaded,
        ])->assertCreated()
          ->assertJsonPath('status', 'queued');

        $submissionId = $uploadResp->json('id');

        // Student upload automatically dispatches 1 grading job; student cannot call privileged /grade
        $this->assertSame(1, DB::table('jobs')->count());
        $this->actingAs($scope['student'], 'api')
            ->postJson("/api/submissions/{$submissionId}/grade")
            ->assertForbidden();

        // Execute the queued ProcessGradingJob through Laravel's queue worker
        Artisan::call('queue:work', [
            '--once'  => true,
            '--tries' => 1,
        ]);

        $this->assertSame(0, DB::table('jobs')->count());

        $submission = Submission::findOrFail($submissionId);
        $this->assertSame('flagged', $submission->status);

        $check = DeterministicCheck::where('submission_id', $submissionId)->firstOrFail();
        $this->assertSame('RUBRIC-MISSING', $check->criterion_code);
        $this->assertSame('NEEDS_REVIEW', $check->evaluation_status);
        $this->assertNull($check->score);

        $finalScore = FinalScore::where('submission_id', $submissionId)->firstOrFail();
        $this->assertSame(100.0, $finalScore->unresolved_points);
        $this->assertNull($finalScore->final_score);

        // Cannot confirm without an explicit Proctor score and remark
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/submissions/{$submissionId}/confirm-score", [])
            ->assertStatus(422);
    }

    public function test_secure_upload_validation_enforces_official_competencies_ooxml_safety_and_sha256(): void
    {
        Storage::fake('local');
        $scope = $this->createScope('UPLOAD-SECURITY', 'word');
        ExamSkill::create(['exam_id' => $scope['exam']->id, 'skill_type' => 'spreadsheet', 'enabled' => true]);
        ExamSkill::create(['exam_id' => $scope['exam']->id, 'skill_type' => 'database', 'enabled' => true]);
        ExamSkill::create(['exam_id' => $scope['exam']->id, 'skill_type' => 'programming', 'programming_language' => 'python', 'enabled' => true]);

        // 1. Valid .docx upload stores exact SHA-256 hash
        $docxPath = base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx');
        $expectedHash = hash_file('sha256', $docxPath);
        $docxUpload = new UploadedFile($docxPath, 'report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $resp = $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $docxUpload,
        ])->assertCreated();

        $subFile = SubmissionFile::where('submission_id', $resp->json('id'))->firstOrFail();
        $this->assertSame($expectedHash, $subFile->file_hash_sha256);

        // 2. Deprecated web_development competency is rejected for new submissions
        $htmlUpload = UploadedFile::fake()->createWithContent('index.html', '<html><body>Hello</body></html>');
        $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'web_development',
            'file'       => $htmlUpload,
        ])->assertStatus(422);

        // 3. Legacy .csv and .xls formats are rejected for spreadsheet
        $csvUpload = UploadedFile::fake()->createWithContent('sheet.csv', "Item,Qty\nKeyboard,3\n");
        $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'spreadsheet',
            'file'       => $csvUpload,
        ])->assertStatus(422);

        // 4. Corrupt non-ZIP disguised as .docx is rejected
        $fakeDocx = UploadedFile::fake()->createWithContent('fake.docx', 'not a real zip archive');
        $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $fakeDocx,
        ])->assertStatus(422);

        // 5. Macro-enabled .docx (containing word/vbaProject.bin) is rejected
        $macroDocxPath = $this->buildZipFixture('macro.docx', [
            '[Content_Types].xml' => '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
            'word/document.xml'   => '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>',
            'word/vbaProject.bin' => 'macro-binary-payload',
        ]);
        $macroUpload = new UploadedFile($macroDocxPath, 'macro.docx', 'application/octet-stream', null, true);
        $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $macroUpload,
        ])->assertStatus(422);

        // 6. Disguised ZIP archive uploaded as .py is rejected
        $disguisedPy = new UploadedFile($docxPath, 'exploit.py', 'text/x-python', null, true);
        $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'programming',
            'file'       => $disguisedPy,
        ])->assertStatus(422);

        // 7. Multiple files uploaded for programming are rejected
        $py1 = UploadedFile::fake()->createWithContent('one.py', "print(1)\n");
        $py2 = UploadedFile::fake()->createWithContent('two.py', "print(2)\n");
        $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'programming',
            'files'      => [$py1, $py2],
        ])->assertStatus(422);
    }

    public function test_word_processing_evaluator_matches_verified_reference_scores_14_17_20(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => json_encode([
                    'justification' => 'Scores were computed deterministically from the WP-02 rubric criteria.',
                    'feedback'      => 'Ensure all required sections and consistent body fonts are applied.',
                ]),
                'total_duration' => 17_500_000_000,
            ], 200),
        ]);

        $scope = $this->createScope('WP-REGRESSION', 'word');
        $this->seedWordProcessingReferenceRubric($scope['exam']->id, $scope['admin']->id);

        $orchestrator = app(EvaluationOrchestratorService::class);

        $samples = [
            'SARAS_Test05_Word_Processing_Sample.docx' => [
                'points'   => 14.0,
                'pct'      => 70.0,
                'criteria' => [
                    'WP-02-01' => ['status' => 'MET', 'score' => 4.0],
                    'WP-02-02' => ['status' => 'MET', 'score' => 3.0],
                    'WP-02-03' => ['status' => 'NOT_MET', 'score' => 0.0], // Missing Objectives
                    'WP-02-04' => ['status' => 'MET', 'score' => 4.0],
                    'WP-02-05' => ['status' => 'NOT_MET', 'score' => 0.0], // Inconsistent fonts (aptos, arial, times new roman)
                    'WP-02-06' => ['status' => 'MET', 'score' => 3.0],     // PAGE field present in footer
                ],
            ],
            'SARAS_Test06_With_Objectives.docx' => [
                'points'   => 17.0,
                'pct'      => 85.0,
                'criteria' => [
                    'WP-02-01' => ['status' => 'MET', 'score' => 4.0],
                    'WP-02-02' => ['status' => 'MET', 'score' => 3.0],
                    'WP-02-03' => ['status' => 'MET', 'score' => 3.0],     // Objectives present
                    'WP-02-04' => ['status' => 'MET', 'score' => 4.0],
                    'WP-02-05' => ['status' => 'NOT_MET', 'score' => 0.0], // Inconsistent fonts (aptos, arial, times new roman)
                    'WP-02-06' => ['status' => 'MET', 'score' => 3.0],     // PAGE field present in footer
                ],
            ],
            'SARAS_Test07_Complete.docx' => [
                'points'   => 20.0,
                'pct'      => 100.0,
                'criteria' => [
                    'WP-02-01' => ['status' => 'MET', 'score' => 4.0],
                    'WP-02-02' => ['status' => 'MET', 'score' => 3.0],
                    'WP-02-03' => ['status' => 'MET', 'score' => 3.0],
                    'WP-02-04' => ['status' => 'MET', 'score' => 4.0],
                    'WP-02-05' => ['status' => 'MET', 'score' => 3.0],     // Consistent single font (aptos)
                    'WP-02-06' => ['status' => 'MET', 'score' => 3.0],     // PAGE field present in footer
                ],
            ],
        ];

        foreach ($samples as $fileName => $expected) {
            $student = User::create([
                'name'       => 'Student ' . $fileName,
                'email'      => strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $fileName)) . '@saras.test',
                'student_id' => '2026-' . substr(md5($fileName), 0, 5),
                'password'   => bcrypt('password123'),
                'role'       => 'student',
            ]);

            $submission = $this->storeFixtureSubmission(
                $student->id,
                $scope['exam']->id,
                'word',
                base_path("tests/Fixtures/Evaluation/{$fileName}"),
                $fileName
            );

            $orchestrator->evaluateSubmission($submission, $scope['proctor']->id);

            $finalScore = FinalScore::where('submission_id', $submission->id)->firstOrFail();
            $this->assertSame($expected['points'], $finalScore->awarded_points, "Mismatch on {$fileName} awarded_points");
            $this->assertSame(20.0, $finalScore->max_points, "Mismatch on {$fileName} max_points");
            $this->assertSame(0.0, $finalScore->unresolved_points, "Mismatch on {$fileName} unresolved_points");
            $this->assertSame($expected['pct'], $finalScore->percentage_score, "Mismatch on {$fileName} percentage_score");
            $this->assertSame($expected['points'], $finalScore->final_score, "Mismatch on {$fileName} final_score");

            $checks = DeterministicCheck::where('submission_id', $submission->id)->get()->keyBy('criterion_code');
            foreach ($expected['criteria'] as $cCode => $critExpected) {
                $this->assertTrue($checks->has($cCode), "Missing check {$cCode} on {$fileName}");
                $check = $checks->get($cCode);
                $this->assertSame($critExpected['status'], $check->evaluation_status, "Mismatch status on {$cCode} for {$fileName}");
                $this->assertSame($critExpected['score'], (float) $check->score, "Mismatch score on {$cCode} for {$fileName}");
            }
        }
    }

    public function test_word_processing_unresolved_body_font_yields_needs_review_not_fabricated_pass(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response(['error' => 'Offline'], 503),
        ]);

        $scope = $this->createScope('WP-FONT-UNKNOWN', 'word');
        $this->seedWordProcessingReferenceRubric($scope['exam']->id, $scope['admin']->id);

        // Build a valid DOCX where body runs have no explicit font and styles.xml has no Normal font
        $ambiguousDocx = $this->buildZipFixture('ambiguous_font.docx', [
            '[Content_Types].xml' => '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>',
            'word/document.xml'   => '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
                . '<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Report Title</w:t></w:r></w:p>'
                . '<w:p><w:r><w:t>Introduction</w:t></w:r></w:p>'
                . '<w:p><w:r><w:t>Body text with inherited theme font that is not explicitly declared.</w:t></w:r></w:p>'
                . '</w:body></w:document>',
        ]);

        $submission = $this->storeFixtureSubmission(
            $scope['student']->id,
            $scope['exam']->id,
            'word',
            $ambiguousDocx,
            'ambiguous_font.docx'
        );

        app(EvaluationOrchestratorService::class)->evaluateSubmission($submission, $scope['proctor']->id);

        $fontCheck = DeterministicCheck::where('submission_id', $submission->id)
            ->where('criterion_code', 'WP-02-05')
            ->firstOrFail();

        $this->assertSame('NEEDS_REVIEW', $fontCheck->evaluation_status);
        $this->assertNull($fontCheck->score);

        $finalScore = FinalScore::where('submission_id', $submission->id)->firstOrFail();
        $this->assertSame(3.0, $finalScore->unresolved_points);
        $this->assertNull($finalScore->final_score);
    }

    public function test_spreadsheet_evaluator_matches_verified_reference_scores_20_15_and_accepts_equivalent_formulas(): void
    {
        Storage::fake('local');
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => json_encode([
                    'justification' => 'Spreadsheet rubric criteria were verified by the backend.',
                    'feedback'      => 'Check D4, D6, and D7 formulas in the buggy workbook.',
                ]),
                'total_duration' => 18_200_000_000,
            ], 200),
        ]);

        $scope = $this->createScope('SS-REGRESSION', 'spreadsheet');
        $this->seedSpreadsheetReferenceRubric($scope['exam']->id, $scope['admin']->id);

        $orchestrator = app(EvaluationOrchestratorService::class);

        $samples = [
            'SARAS_Spreadsheet_Test01_Correct.xlsx' => [
                'points'   => 20.0,
                'pct'      => 100.0,
                'criteria' => [
                    'SS-01-01' => ['status' => 'MET', 'score' => 3.0],
                    'SS-01-02' => ['status' => 'MET', 'score' => 3.0],
                    'SS-01-03' => ['status' => 'MET', 'score' => 4.0],
                    'SS-01-04' => ['status' => 'MET', 'score' => 5.0],
                    'SS-01-05' => ['status' => 'MET', 'score' => 3.0],
                    'SS-01-06' => ['status' => 'MET', 'score' => 2.0],
                ],
            ],
            'SARAS_Spreadsheet_Test01_Buggy.xlsx' => [
                'points'   => 15.0,
                'pct'      => 75.0,
                'criteria' => [
                    'SS-01-01' => ['status' => 'MET', 'score' => 3.0],
                    'SS-01-02' => ['status' => 'MET', 'score' => 3.0],
                    'SS-01-03' => ['status' => 'MET', 'score' => 4.0],
                    'SS-01-04' => ['status' => 'PARTIAL', 'score' => 3.0], // 3/5: D4 has =B4+C4, D6 has =B6+C6
                    'SS-01-05' => ['status' => 'NOT_MET', 'score' => 0.0], // D7 has =SUM(D2:D5) instead of =SUM(D2:D6)
                    'SS-01-06' => ['status' => 'MET', 'score' => 2.0],
                ],
            ],
        ];

        foreach ($samples as $fileName => $expected) {
            $student = User::create([
                'name'       => 'Student ' . $fileName,
                'email'      => strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $fileName)) . '@saras.test',
                'student_id' => '2026-' . substr(md5($fileName), 0, 5),
                'password'   => bcrypt('password123'),
                'role'       => 'student',
            ]);

            $submission = $this->storeFixtureSubmission(
                $student->id,
                $scope['exam']->id,
                'spreadsheet',
                base_path("tests/Fixtures/Evaluation/{$fileName}"),
                $fileName
            );

            $orchestrator->evaluateSubmission($submission, $scope['proctor']->id);

            $finalScore = FinalScore::where('submission_id', $submission->id)->firstOrFail();
            $this->assertSame($expected['points'], $finalScore->awarded_points, "Mismatch on {$fileName} awarded_points");
            $this->assertSame(20.0, $finalScore->max_points, "Mismatch on {$fileName} max_points");
            $this->assertSame(0.0, $finalScore->unresolved_points, "Mismatch on {$fileName} unresolved_points");
            $this->assertSame($expected['pct'], $finalScore->percentage_score, "Mismatch on {$fileName} percentage_score");

            $checks = DeterministicCheck::where('submission_id', $submission->id)->get()->keyBy('criterion_code');
            foreach ($expected['criteria'] as $cCode => $critExpected) {
                $this->assertTrue($checks->has($cCode), "Missing check {$cCode} on {$fileName}");
                $check = $checks->get($cCode);
                $this->assertSame($critExpected['status'], $check->evaluation_status, "Mismatch status on {$cCode} for {$fileName}");
                $this->assertSame($critExpected['score'], (float) $check->score, "Mismatch score on {$cCode} for {$fileName}");
            }

            if ($fileName === 'SARAS_Spreadsheet_Test01_Buggy.xlsx') {
                $lineTotalDetails = json_decode($checks->get('SS-01-04')->details, true);
                $this->assertCount(2, $lineTotalDetails['incorrect_formulas']);
                $this->assertSame('D4', $lineTotalDetails['incorrect_formulas'][0]['cell']);
                $this->assertSame('D6', $lineTotalDetails['incorrect_formulas'][1]['cell']);

                $grandTotalDetails = json_decode($checks->get('SS-01-05')->details, true);
                $this->assertCount(1, $grandTotalDetails['incorrect_formulas']);
                $this->assertSame('D7', $grandTotalDetails['incorrect_formulas'][0]['cell']);
                $this->assertSame('=SUM(D2:D5)', $grandTotalDetails['incorrect_formulas'][0]['actual']);
            }
        }

        // Verify algebraically equivalent formulas (C2*B2, PRODUCT(B2,C2), D2+D3+D4+D5+D6) are accepted
        $altXlsx = $this->buildAlternativeFormulaXlsx();
        $altSubmission = $this->storeFixtureSubmission(
            $scope['student']->id,
            $scope['exam']->id,
            'spreadsheet',
            $altXlsx,
            'alternative_valid.xlsx'
        );

        $orchestrator->evaluateSubmission($altSubmission, $scope['proctor']->id);
        $altScore = FinalScore::where('submission_id', $altSubmission->id)->firstOrFail();
        $this->assertSame(20.0, $altScore->awarded_points);
        $this->assertSame(100.0, $altScore->percentage_score);
    }

    public function test_full_end_to_end_student_upload_queue_evaluation_faculty_validation_and_official_release(): void
    {
        Storage::fake('local');
        Config::set('queue.default', 'database');

        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => json_encode([
                    'justification' => 'The submission earned 14/20 based on Title, Introduction, Conclusion, and footer PAGE field.',
                    'feedback'      => 'Add the Objectives section and apply a single consistent font across all body paragraphs.',
                ]),
                'total_duration' => 19_100_000_000,
            ], 200),
        ]);

        $scope = $this->createScope('FULL-E2E-FLOW', 'word');
        $this->seedWordProcessingReferenceRubric($scope['exam']->id, $scope['admin']->id);

        // 1. Student uploads valid .docx assessment file
        $docxPath = base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx');
        $upload = new UploadedFile($docxPath, 'SARAS_Test05_Word_Processing_Sample.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $uploadResp = $this->actingAs($scope['student'], 'api')->post('/api/submissions', [
            'session_token' => $this->fixtureSessionToken($scope['student'], $scope['exam']->id),
            'exam_id'    => $scope['exam']->id,
            'skill_area' => 'word',
            'file'       => $upload,
        ])->assertCreated();

        $submissionId = $uploadResp->json('id');

        // A queued upload must not dispatch a second job.
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/submissions/{$submissionId}/grade")
            ->assertStatus(409);

        // 3. Background queue worker processes the submission
        Artisan::call('queue:work', [
            '--once'  => true,
            '--tries' => 1,
        ]);

        $submission = Submission::with(['deterministicChecks', 'aiAssessment', 'finalScore'])->findOrFail($submissionId);
        $this->assertSame('provisional', $submission->status);
        $this->assertSame(14.0, $submission->finalScore->awarded_points);
        $this->assertSame(20.0, $submission->finalScore->max_points);
        $this->assertSame(70.0, $submission->finalScore->percentage_score);
        $this->assertSame('completed', $submission->aiAssessment->status);

        // 4. Official results cannot be released before Proctor validation
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/students/{$scope['student']->id}/release", [
                'exam_id'           => $scope['exam']->id,
                'revalida_cycle_id' => $scope['cycle']->id,
            ])
            ->assertStatus(422);

        // 5. Proctor reviews and confirms the outcome
        $this->actingAs($scope['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submissionId}/review", [
                'proctor_score'    => 14,
                'proctor_feedback' => 'Verified 14/20 rubric score and AI feedback.',
            ])
            ->assertOk()
            ->assertJsonPath('final_score.status', 'confirmed')
            ->assertJsonPath('final_score.final_score', 14);

        // 6. Proctor releases official results after confirmation
        $this->actingAs($scope['proctor'], 'api')
            ->postConfirmedRelease("/api/proctor/students/{$scope['student']->id}/release", [
                'exam_id'  => $scope['exam']->id,
                'cycle_id' => $scope['cycle']->id,
            ])
            ->assertOk()
            ->assertJsonPath('released_count', 1);

        // 7. Student can now access the released official summary
        $this->actingAs($scope['student'], 'api')
            ->getJson("/api/results/student/{$scope['student']->id}/summary?cycle_id={$scope['cycle']->id}&exam_id={$scope['exam']->id}")
            ->assertOk()
            ->assertJsonPath('is_released', true);
    }

    private function seedWordProcessingReferenceRubric(int $examId, int $adminId): Rubric
    {
        $rubric = Rubric::create([
            'exam_id'    => $examId,
            'created_by' => $adminId,
            'version'    => 1,
            'name'       => 'WP-02 Word Processing Rubric',
        ]);

        $defs = [
            ['WP-02-01', 'Document title', 4, ['check' => 'document_title']],
            ['WP-02-02', 'Introduction', 3, ['check' => 'section_heading', 'heading' => 'Introduction']],
            ['WP-02-03', 'Objectives', 3, ['check' => 'section_heading', 'heading' => 'Objectives']],
            ['WP-02-04', 'Conclusion', 4, ['check' => 'section_heading', 'heading' => 'Conclusion']],
            ['WP-02-05', 'Consistent font', 3, ['check' => 'consistent_body_font']],
            ['WP-02-06', 'Page-number field', 3, ['check' => 'page_number_field']],
        ];

        foreach ($defs as $idx => [$code, $label, $pts, $rule]) {
            RubricCriterion::create([
                'rubric_id'      => $rubric->id,
                'skill_type'     => 'word',
                'criterion_code' => $code,
                'criteria'       => $label,
                'description'    => $label,
                'eval_type'      => 'deterministic',
                'weight'         => $pts * 5,
                'max_points'     => $pts,
                'sort_order'     => $idx + 1,
                'rule_config'    => $rule,
            ]);
        }

        return $rubric;
    }

    private function seedSpreadsheetReferenceRubric(int $examId, int $adminId): Rubric
    {
        $rubric = Rubric::create([
            'exam_id'    => $examId,
            'created_by' => $adminId,
            'version'    => 1,
            'name'       => 'SS-01 Spreadsheet Rubric',
        ]);

        $defs = [
            [
                'SS-01-01',
                'Required worksheet',
                3,
                ['check' => 'required_worksheet', 'sheet' => 'Sales Report'],
            ],
            [
                'SS-01-02',
                'Required headers',
                3,
                [
                    'check'      => 'required_headers',
                    'sheet'      => 'Sales Report',
                    'header_row' => 1,
                    'headers'    => ['Item', 'Quantity', 'Unit Price', 'Line Total'],
                ],
            ],
            [
                'SS-01-03',
                'Reference input data',
                4,
                [
                    'check'     => 'reference_input_data',
                    'sheet'     => 'Sales Report',
                    'start_row' => 2,
                    'columns'   => ['A', 'B', 'C'],
                    'rows'      => [
                        ['Keyboard', 3, 750],
                        ['Mouse', 5, 350],
                        ['USB Drive', 4, 420],
                        ['Headset', 2, 1450],
                        ['Webcam', 1, 2350],
                    ],
                ],
            ],
            [
                'SS-01-04',
                'Five line-total formulas',
                5,
                [
                    'check'    => 'line_total_formulas',
                    'sheet'    => 'Sales Report',
                    'formulas' => [
                        'D2' => 'B2*C2',
                        'D3' => 'B3*C3',
                        'D4' => 'B4*C4',
                        'D5' => 'B5*C5',
                        'D6' => 'B6*C6',
                    ],
                ],
            ],
            [
                'SS-01-05',
                'Grand-total formula',
                3,
                [
                    'check'    => 'grand_total_formula',
                    'sheet'    => 'Sales Report',
                    'cell'     => 'D7',
                    'expected' => 'SUM(D2:D6)',
                ],
            ],
            [
                'SS-01-06',
                'Peso number formatting',
                2,
                [
                    'check'  => 'peso_number_formatting',
                    'sheet'  => 'Sales Report',
                    'symbol' => '₱',
                    'cells'  => ['C2', 'C3', 'C4', 'C5', 'C6', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'],
                ],
            ],
        ];

        foreach ($defs as $idx => [$code, $label, $pts, $rule]) {
            RubricCriterion::create([
                'rubric_id'      => $rubric->id,
                'skill_type'     => 'spreadsheet',
                'criterion_code' => $code,
                'criteria'       => $label,
                'description'    => $label,
                'eval_type'      => 'deterministic',
                'weight'         => $pts * 5,
                'max_points'     => $pts,
                'sort_order'     => $idx + 1,
                'rule_config'    => $rule,
            ]);
        }

        return $rubric;
    }

    private function buildAlternativeFormulaXlsx(): string
    {
        $source = base_path('tests/Fixtures/Evaluation/SARAS_Spreadsheet_Test01_Correct.xlsx');
        $target = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_alt_' . uniqid() . '.xlsx';
        copy($source, $target);
        $this->tempFiles[] = $target;

        $zip = new ZipArchive();
        $this->assertTrue($zip->open($target) === true);
        $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $sheetXml = str_replace('<f>B2*C2</f>', '<f>C2*B2</f>', $sheetXml);
        $sheetXml = str_replace('<f>B3*C3</f>', '<f>PRODUCT(B3,C3)</f>', $sheetXml);
        $sheetXml = str_replace('<f>SUM(D2:D6)</f>', '<f>D2+D3+D4+D5+D6</f>', $sheetXml);
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheetXml);
        $zip->close();

        return $target;
    }

    private function buildZipFixture(string $name, array $entries): string
    {
        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_' . uniqid() . '_' . $name;
        $this->tempFiles[] = $path;

        $zip = new ZipArchive();
        $this->assertTrue($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE));
        foreach ($entries as $entryName => $content) {
            $zip->addFromString($entryName, $content);
        }
        $zip->close();

        return $path;
    }

    private function storeFixtureSubmission(
        int $studentId,
        int $examId,
        string $skillArea,
        string $sourcePath,
        string $fileName
    ): Submission {
        $submission = Submission::create([
            'student_id'   => $studentId,
            'exam_id'      => $examId,
            'skill_area'   => $skillArea,
            'status'       => 'submitted',
            'submitted_at' => now(),
        ]);

        $relativePath = "submissions/{$submission->id}/{$fileName}";
        $bytes = file_get_contents($sourcePath);
        Storage::disk('local')->put($relativePath, $bytes);

        SubmissionFile::create([
            'submission_id'    => $submission->id,
            'file_type'        => strtolower(pathinfo($fileName, PATHINFO_EXTENSION)),
            'file_path'        => $relativePath,
            'original_name'    => $fileName,
            'file_size'        => strlen($bytes),
            'mime_type'        => 'application/octet-stream',
            'file_hash_sha256' => hash('sha256', $bytes),
        ]);

        return $submission;
    }

    private function createScope(string $suffix, string $skill): array
    {
        $admin = User::create([
            'name'     => 'Admin ' . $suffix,
            'email'    => "admin-{$suffix}@saras.test",
            'password' => bcrypt('password123'),
            'role'     => 'admin',
        ]);

        $proctor = User::create([
            'name'     => 'Proctor ' . $suffix,
            'email'    => "proctor-{$suffix}@saras.test",
            'password' => bcrypt('password123'),
            'role'     => 'proctor',
        ]);

        $student = User::create([
            'name'       => 'Student ' . $suffix,
            'email'      => "student-{$suffix}@saras.test",
            'student_id' => '2026-' . substr(md5($suffix), 0, 5),
            'password'   => bcrypt('password123'),
            'role'       => 'student',
        ]);

        $cycle = RevalidaCycle::create([
            'school_year_label' => 'SY-' . $suffix,
            'status'            => 'active',
            'is_active'         => true,
        ]);

        $exam = Exam::create([
            'revalida_cycle_id'     => $cycle->id,
            'name'                  => 'Exam ' . $suffix,
            'code'                  => 'EX-' . $suffix,
            'status'                => 'active',
            'required_skills_count' => 1,
            'created_by'            => $admin->id,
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
}
