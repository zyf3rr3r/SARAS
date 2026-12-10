<?php

namespace Tests\Feature;

use App\Events\GradingStatusUpdated;
use App\Mail\PasswordResetMail;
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
use App\Models\TestCase as RubricTestCase;
use App\Models\User;
use App\Services\ProgrammingSandboxService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class Phase31AuthAndConfidentialitySecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_hardcoded_proctor_backdoor_passwords_are_rejected_and_never_overwrite_hash(): void
    {
        $originalHash = Hash::make('RealSecurePass!2026');
        $proctor = User::create([
            'name'     => 'Fixture Proctor',
            'email'    => 'proctor@smccnasipit.edu.ph',
            'password' => $originalHash,
            'role'     => 'proctor',
        ]);

        foreach (['proctor123', 'Proctor@123', 'faculty123', 'Faculty@123'] as $legacyBackdoor) {
            $this->postJson('/api/auth/login', [
                'identifier' => 'proctor@smccnasipit.edu.ph',
                'password'   => $legacyBackdoor,
            ])->assertUnauthorized()
                ->assertExactJson(['error' => 'Invalid credentials']);
        }

        // Stored password hash must never have been overwritten
        $this->assertTrue(Hash::check('RealSecurePass!2026', $proctor->fresh()->password));
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $proctor->id,
            'action'  => 'failed_login',
        ]);

        // Legacy faculty alias authenticates strictly with its real stored password
        $legacyFaculty = User::create([
            'name'     => 'Fixture Legacy Faculty',
            'email'    => 'legacy.faculty@example.test',
            'password' => Hash::make('FacultyReal!2026'),
            'role'     => 'faculty',
        ]);

        $this->postJson('/api/auth/login', [
            'identifier' => 'legacy.faculty@example.test',
            'password'   => 'FacultyReal!2026',
        ])->assertOk()
            ->assertJsonPath('user.canonical_role', 'proctor');
    }

    public function test_registration_rejects_empty_punctuation_masked_and_short_password_inputs(): void
    {
        $room = Room::create(['name' => 'Fixture Lab 1', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Fixture Reg Exam', 'code' => 'FIX-REG-01', 'status' => 'active']);

        RoomAssignment::create([
            'student_id'   => 'FIX-2026-100',
            'student_name' => 'Elena Cruz Mendoza',
            'room_id'      => $room->id,
            'exam_id'      => $exam->id,
        ]);

        // Punctuation-only / empty-normalized / masked names must NEVER align
        foreach (['---', '!!!', '   ', 'E**** C**** M****', 'E', 'Wrong Name'] as $badName) {
            $this->postJson('/api/auth/register', [
                'student_id'            => 'FIX-2026-100',
                'name'                  => $badName,
                'email'                 => 'hijack@example.test',
                'password'              => 'StrongPass123!',
                'password_confirmation' => 'StrongPass123!',
            ])->assertStatus(in_array(trim($badName), [''], true) ? 400 : 422);

            if (trim($badName) !== '') {
                $this->postJson('/api/auth/register/lookup', [
                    'student_id' => 'FIX-2026-100',
                    'full_name'  => $badName,
                ])->assertStatus(422);
            }
        }

        // Short password (< 8 chars) rejected
        $this->postJson('/api/auth/register', [
            'student_id'            => 'FIX-2026-100',
            'name'                  => 'Elena Mendoza',
            'email'                 => 'elena.fix@example.test',
            'password'              => 'short6',
            'password_confirmation' => 'short6',
        ])->assertStatus(400);

        // Legitimate verified lookup and registration succeed
        $this->postJson('/api/auth/register/lookup', [
            'student_id' => 'FIX-2026-100',
            'full_name'  => 'Elena Mendoza',
        ])->assertOk()
            ->assertJsonPath('identity_verified', true)
            ->assertJsonPath('student_name', 'Elena Cruz Mendoza');

        $this->postJson('/api/auth/register', [
            'student_id'            => 'FIX-2026-100',
            'name'                  => 'Elena Mendoza',
            'email'                 => 'elena.fix@example.test',
            'password'              => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ])->assertOk()
            ->assertJsonPath('user.role', 'student');

        // Duplicate registration for same student_id is rejected
        $this->postJson('/api/auth/register', [
            'student_id'            => 'FIX-2026-100',
            'name'                  => 'Elena Mendoza',
            'email'                 => 'elena.dup@example.test',
            'password'              => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ])->assertStatus(409);
    }

    public function test_password_reset_hashes_token_never_logs_plaintext_is_single_use_and_revokes_session(): void
    {
        Mail::fake();
        Log::spy();

        $user = User::create([
            'name'     => 'Fixture Recovery User',
            'email'    => 'recovery.fix@example.test',
            'password' => Hash::make('InitialPass123!'),
            'role'     => 'proctor',
        ]);

        // Establish an active JWT session first
        $loginToken = $this->postJson('/api/auth/login', [
            'identifier' => $user->email,
            'password'   => 'InitialPass123!',
        ])->assertOk()->json('access_token');

        $capturedResetUrl = null;
        $this->postJson('/api/auth/forgot-password', ['email' => $user->email])->assertOk();

        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use ($user, &$capturedResetUrl) {
            $capturedResetUrl = $mail->resetUrl;
            return $mail->hasTo($user->email);
        });

        $this->assertNotNull($capturedResetUrl);
        parse_str((string) parse_url($capturedResetUrl, PHP_URL_QUERY), $queryParams);
        $plainToken = $queryParams['token'] ?? '';
        $this->assertSame(64, strlen($plainToken));

        // Raw token must NOT exist in cache or application logs; only SHA-256 hash key exists
        $this->assertNull(Cache::get('pwd_reset_' . $plainToken));
        $this->assertNotNull(Cache::get('pwd_reset_sha256_' . hash('sha256', $plainToken)));
        Log::shouldNotHaveReceived('info');

        // Reset password succeeds
        $this->postJson('/api/auth/reset-password', [
            'token'                 => $plainToken,
            'password'              => 'NewSecurePass123!',
            'password_confirmation' => 'NewSecurePass123!',
        ])->assertOk();

        // Single-use: second attempt with same token must fail
        $this->postJson('/api/auth/reset-password', [
            'token'                 => $plainToken,
            'password'              => 'AnotherPass123!',
            'password_confirmation' => 'AnotherPass123!',
        ])->assertStatus(400);

        // Previous JWT session must be revoked (active_session_id cleared)
        $this->assertNull($user->fresh()->active_session_id);
        app(\Tymon\JWTAuth\JWT::class)->unsetToken();
        \Illuminate\Support\Facades\Auth::forgetGuards();
        $this->withToken($loginToken)->getJson('/api/auth/me')->assertUnauthorized();

        // Audit log must record reset_password without leaking raw token or password
        $audit = AuditLog::where('action', 'reset_password')->where('user_id', $user->id)->firstOrFail();
        $this->assertStringNotContainsString($plainToken, json_encode($audit->toArray()));
        $this->assertStringNotContainsString('NewSecurePass123!', json_encode($audit->toArray()));
    }

    public function test_students_are_blocked_from_rubrics_templates_hidden_test_cases_and_from_template_works(): void
    {
        $proctor = User::create([
            'name' => 'Fixture Rubric Proctor', 'email' => 'rubric.p@example.test',
            'password' => Hash::make('Password123!'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Fixture Rubric Student', 'email' => 'rubric.s@example.test',
            'student_id' => 'FIX-RUB-01', 'password' => Hash::make('Password123!'), 'role' => 'student',
        ]);

        $room = Room::create(['name' => 'Fixture Lab R', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Fixture Rubric Exam', 'code' => 'FIX-RUB-EXAM', 'status' => 'active']);
        RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
            'exam_id' => $exam->id, 'room_id' => $room->id,
        ]);

        // Assigned Proctor creates rubric from template (previously 500 missing method)
        $created = $this->actingAs($proctor, 'api')
            ->postJson('/api/rubrics/from-template', [
                'exam_id'     => $exam->id,
                'template_id' => 'programming_comprehensive',
            ])
            ->assertCreated();

        $rubricId = $created->json('id');
        $this->assertNotEmpty($rubricId);

        // Student is strictly denied on /rubrics, /rubrics/templates, /rubrics/{id}, and /rubrics/from-template
        $this->actingAs($student, 'api')->getJson('/api/rubrics')->assertForbidden();
        $this->actingAs($student, 'api')->getJson('/api/rubrics/templates')->assertForbidden();
        $this->actingAs($student, 'api')->getJson("/api/rubrics/{$rubricId}")->assertForbidden();
        $this->actingAs($student, 'api')->postJson('/api/rubrics/from-template', [
            'exam_id' => $exam->id, 'template_id' => 'programming_comprehensive',
        ])->assertForbidden();

        // Hidden test case sanitization masks secret inputs and expected outputs
        $sanitized = ProgrammingSandboxService::sanitizeTestResultRow([
            'name'            => 'Hidden Boundary',
            'input'           => 'secret_input_42',
            'values'          => [1, 2, 3],
            'expected'        => 'secret_answer_99',
            'expected_output' => 'secret_answer_99',
            'is_hidden'       => true,
            'passed'          => false,
        ]);
        $this->assertSame('[HIDDEN]', $sanitized['input']);
        $this->assertSame('[HIDDEN]', $sanitized['values']);
        $this->assertSame('[HIDDEN]', $sanitized['expected']);
        $this->assertSame('[HIDDEN]', $sanitized['expected_output']);
    }

    public function test_unreleased_scores_and_internal_ai_or_checker_data_are_confidential_across_all_student_endpoints(): void
    {
        $proctor = User::create([
            'name' => 'Fixture Conf Proctor', 'email' => 'conf.p@example.test',
            'password' => Hash::make('Password123!'), 'role' => 'proctor',
        ]);
        $student = User::create([
            'name' => 'Fixture Conf Student', 'email' => 'conf.s@example.test',
            'student_id' => 'FIX-CONF-01', 'password' => Hash::make('Password123!'), 'role' => 'student',
        ]);
        $otherStudent = User::create([
            'name' => 'Fixture Other Student', 'email' => 'conf.other@example.test',
            'student_id' => 'FIX-CONF-02', 'password' => Hash::make('Password123!'), 'role' => 'student',
        ]);

        $cycle = RevalidaCycle::create(['school_year_label' => 'SY-FIX-CONF', 'status' => 'active', 'is_active' => true]);
        $room = Room::create(['name' => 'Fixture Lab C', 'capacity' => 20]);
        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id, 'name' => 'Fixture Conf Exam',
            'code' => 'FIX-CONF-EXAM', 'status' => 'active',
        ]);
        foreach (['word', 'database'] as $skill) {
            ExamSkill::create(['exam_id' => $exam->id, 'skill_type' => $skill, 'enabled' => true]);
        }
        $rubric = Rubric::create(['exam_id' => $exam->id, 'name' => 'Conf Rubric', 'status' => 'approved', 'approved_by' => $proctor->id, 'approved_at' => now()]);
        $wordCrit = RubricCriterion::create(['rubric_id' => $rubric->id, 'skill_type' => 'word', 'criterion_code' => 'W1', 'criteria' => 'Formatting', 'max_points' => 100, 'weight' => 100, 'eval_type' => 'deterministic']);
        $dbCrit = RubricCriterion::create(['rubric_id' => $rubric->id, 'skill_type' => 'database', 'criterion_code' => 'D1', 'criteria' => 'Schema', 'max_points' => 100, 'weight' => 100, 'eval_type' => 'deterministic']);

        StudentRevalidaAssignment::create(['student_id' => $student->id, 'revalida_cycle_id' => $cycle->id, 'status' => 'assigned']);
        RoomAssignment::create([
            'student_id' => $student->student_id, 'student_name' => $student->name,
            'student_user_id' => $student->id, 'proctor_user_id' => $proctor->id,
            'exam_id' => $exam->id, 'room_id' => $room->id,
        ]);

        $wordSub = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id, 'rubric_id' => $rubric->id,
            'skill_area' => 'word', 'status' => 'graded', 'submitted_at' => now(),
        ]);
        SubmissionFile::create(['submission_id' => $wordSub->id, 'file_type' => 'docx', 'file_path' => 'submissions/w.docx', 'original_name' => 'w.docx', 'file_size' => 100]);
        DeterministicCheck::create([
            'submission_id' => $wordSub->id, 'rubric_criterion_id' => $wordCrit->id, 'criterion_code' => 'W1',
            'check_type' => 'word_rubric', 'status' => 'passed', 'evaluation_status' => 'MET',
            'score' => 92, 'max_score' => 100, 'details' => ['secret_rule' => 'hidden_check_detail'],
        ]);
        AiAssessment::create([
            'submission_id' => $wordSub->id, 'model_used' => 'qwen3:8b', 'score' => 91,
            'feedback' => 'Internal AI note.', 'justification' => 'Internal AI rationale.', 'assessed_at' => now(),
        ]);
        // Simulate partial/premature release on word ONLY while database is still unreleased
        $wordScore = FinalScore::create([
            'submission_id' => $wordSub->id, 'ai_score' => 91, 'proctor_score' => 92, 'final_score' => 92,
            'max_points' => 100, 'percentage_score' => 92, 'proctor_feedback' => 'Approved word feedback.',
            'status' => 'confirmed', 'reviewed_by' => $proctor->id, 'confirmed_at' => now(),
            'is_released' => true, 'released_by' => $proctor->id, 'released_at' => now(),
        ]);

        $dbSub = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id, 'rubric_id' => $rubric->id,
            'skill_area' => 'database', 'status' => 'graded', 'submitted_at' => now(),
        ]);
        SubmissionFile::create(['submission_id' => $dbSub->id, 'file_type' => 'sql', 'file_path' => 'submissions/d.sql', 'original_name' => 'd.sql', 'file_size' => 100]);
        $dbScore = FinalScore::create([
            'submission_id' => $dbSub->id, 'proctor_score' => 84, 'final_score' => 84,
            'max_points' => 100, 'percentage_score' => 84, 'proctor_feedback' => 'Approved DB feedback.',
            'status' => 'confirmed', 'reviewed_by' => $proctor->id, 'confirmed_at' => now(),
            'is_released' => false,
        ]);

        // Even though wordScore.is_released=true, database is NOT released -> OfficialResultService is NOT released -> ALL 5 endpoints redact!
        $this->actingAs($student, 'api')->getJson('/api/submissions')
            ->assertOk()
            ->assertJsonPath('0.final_score', null)
            ->assertJsonPath('0.ai_assessment', null)
            ->assertJsonPath('1.final_score', null)
            ->assertJsonPath('1.ai_assessment', null);

        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}")
            ->assertOk()
            ->assertJsonPath('is_officially_released', false)
            ->assertJsonPath('final_score', null)
            ->assertJsonPath('ai_assessment', null)
            ->assertJsonPath('deterministic_checks', []);

        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}/checks")->assertForbidden();
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}/ai-assessment")->assertForbidden();
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}/grading-status")
            ->assertOk()
            ->assertJsonPath('is_released', false)
            ->assertJsonPath('checks', [])
            ->assertJsonPath('ai', null)
            ->assertJsonPath('final_score', null);

        // Legacy export-pdf cannot bypass OfficialResultService partial-release gate
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}/export-pdf")->assertForbidden();

        // Cross-student access is forbidden
        $this->actingAs($otherStudent, 'api')->getJson("/api/submissions/{$wordSub->id}")->assertForbidden();
        $this->actingAs($otherStudent, 'api')->getJson("/api/submissions/{$wordSub->id}/grading-status")->assertForbidden();

        // Broadcast payload never leaks checks_passed, score, or AI presence
        $broadcast = (new GradingStatusUpdated($wordSub))->broadcastWith();
        $this->assertArrayNotHasKey('checks_passed', $broadcast);
        $this->assertArrayNotHasKey('has_ai', $broadcast);
        $this->assertArrayNotHasKey('has_score', $broadcast);

        // Now officially release the remaining competency
        $dbScore->update(['is_released' => true, 'released_by' => $proctor->id, 'released_at' => now()]);

        // After full official release: student sees approved final_score & feedback, STILL no raw AI or checker dumps
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}")
            ->assertOk()
            ->assertJsonPath('is_officially_released', true)
            ->assertJsonPath('final_score.final_score', 92)
            ->assertJsonPath('final_score.proctor_feedback', 'Approved word feedback.')
            ->assertJsonMissingPath('final_score.ai_score')
            ->assertJsonPath('ai_assessment', null)
            ->assertJsonPath('deterministic_checks', []);

        // /checks and /ai-assessment stay protected even after release
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}/checks")->assertForbidden();
        $this->actingAs($student, 'api')->getJson("/api/submissions/{$wordSub->id}/ai-assessment")->assertForbidden();

        // Released rubric cannot be renamed/mutated in-place
        $this->actingAs($proctor, 'api')->putJson("/api/rubrics/{$rubric->id}", ['name' => 'New draft'])->assertOk()->assertJsonPath('status', 'draft');
    }

    public function test_pdf_templates_contain_no_fabricated_fallback_scores_or_hardcoded_evaluator_names(): void
    {
        $exam = Exam::create(['name' => 'Fixture Clean PDF Exam', 'code' => 'FIX-PDF-01', 'status' => 'active']);
        $student = User::create([
            'name' => 'Fixture PDF Student', 'email' => 'pdf.s@example.test',
            'student_id' => 'FIX-PDF-S1', 'password' => Hash::make('Password123!'), 'role' => 'student',
        ]);
        $submission = Submission::create([
            'student_id' => $student->id, 'exam_id' => $exam->id,
            'skill_area' => 'word', 'status' => 'provisional', 'submitted_at' => now(),
        ]);
        $room = Room::create(['name' => 'Fixture Lab P', 'capacity' => 25]);

        $rosterHtml = view('pdf.exam_roster', [
            'exam'   => $exam,
            'skills' => collect([(object) ['skill_type' => 'word']]),
            'roster' => [],
            'stats'  => ['total_students' => 0, 'pass_rate' => null, 'mean_score' => null, 'highest_score' => null, 'lowest_score' => null],
        ])->render();

        foreach (['95%', '86.4', '96.5', '72.0', 'Prof. Rowena Dela Cruz', 'BSIT Program Chair'] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $rosterHtml);
        }
        $this->assertStringContainsString('Unconfigured', $rosterHtml);

        $sheetHtml = view('pdf.assessment_sheet', [
            'submission'          => $submission,
            'student'             => $student,
            'exam'                => $exam,
            'roomAssignment'      => null,
            'room'                => null,
            'deterministicChecks' => collect(),
            'aiAssessment'        => null,
            'finalScore'          => null,
            'rubricCriteria'      => collect(),
            'itemizedScores'      => null,
            'isStudentView'       => true,
            'reviewerName'        => 'Assigned Proctor Evaluator',
        ])->render();

        foreach (['2022-01438', 'BSIT 4-A', '90% conf.', 'PASSED (EXEMPLARY)', 'Prof. Rowena Dela Cruz', 'Student demonstrated solid understanding'] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $sheetHtml);
        }

        $signageHtml = view('pdf.room_door_signage', [
            'room'        => $room,
            'assignments' => collect(),
        ])->render();
        $this->assertStringNotContainsString('Prof. Rowena Dela Cruz', $signageHtml);
        $this->assertStringNotContainsString('BSIT 4-A', $signageHtml);
    }
}
