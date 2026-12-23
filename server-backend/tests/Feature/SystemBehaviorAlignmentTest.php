<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Department;
use App\Models\DeterministicCheck;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\FinalScore;
use App\Models\Program;
use App\Models\RevalidaCycle;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\ScoreAdjustmentHistory;
use App\Models\StudentRevalidaAssignment;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Models\UserAccessScope;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use LogicException;
use Tests\TestCase;

class SystemBehaviorAlignmentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['saras.allow_legacy_review_fixture' => true]);
    }

    public function test_confirmation_preserves_partial_evidence_and_marks_zero_points_as_unmet(): void
    {
        $ctx = $this->createMultiCriterionContext('CBA', 'College of Business Administration', 'BSBA', 'BS Business Administration');
        $submission = $ctx['submission'];
        $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/submissions/{$submission->id}/confirm-score", [
                'criteria_scores' => [
                    ['criterion_id' => $ctx['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $ctx['criteria'][1]->id, 'awarded_points' => 0],
                ],
                'justification' => 'The second criterion has no supporting evidence.',
            ])->assertOk()->assertJsonPath('final_score.final_score', 35);

        $checks = $submission->deterministicChecks()->orderBy('id')->get();
        $this->assertSame('PARTIAL', $checks[0]->evaluation_status);
        $this->assertNull($checks[0]->faculty_override_score);
        $this->assertSame('NOT_MET', $checks[1]->evaluation_status);
        $this->assertSame('failed', $checks[1]->status);
        foreach ([0 => 'NOT_MET', 25 => 'PARTIAL', 60 => 'MET'] as $score => $label) {
            $legacy = new DeterministicCheck([
                'evaluation_status' => 'MET', 'max_score' => 60, 'faculty_override_score' => $score,
            ]);
            $this->assertSame($label, $legacy->toArray()['evaluation_status']);
            $this->assertSame('MET', $legacy->getAttributes()['evaluation_status']);
        }
    }

    public function test_itemized_scoring_derives_totals_from_criteria_and_exposes_all_required_fields_on_release(): void
    {
        $ctx = $this->createMultiCriterionContext('CBA', 'College of Business Administration', 'BSBA', 'BS Business Administration');
        $submission = $ctx['submission'];
        $criteria = $ctx['criteria'];

        // Attempting to override a multi-criterion submission using only a flat number must fail (totals are derived)
        $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'faculty_score' => 95,
                'remark'        => 'Trying to set a flat total score directly.',
            ])
            ->assertStatus(422);

        // Confirming with itemized criterion scores derives the total (38 + 52 = 90 / 100)
        $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'criteria_scores' => [
                    [
                        'criterion_id'       => $criteria[0]->id,
                        'awarded_points'     => 38,
                        'criterion_feedback' => 'Formulas are accurate with one minor cell reference issue.',
                    ],
                    [
                        'criterion_id'       => $criteria[1]->id,
                        'awarded_points'     => 52,
                        'criterion_feedback' => 'Financial model layout is well-structured.',
                    ],
                ],
                'justification'       => 'Adjusted Criterion 1 from 35 to 38 and Criterion 2 from 50 to 52 after manual sheet inspection.',
                'supporting_evidence' => 'Worksheet Tab 2 cells D14:D22 verified.',
                'feedback'            => 'Overall strong financial modeling performance.',
            ])
            ->assertOk()
            ->assertJsonPath('final_score.final_score', 90)
            ->assertJsonPath('itemized_scoring.calculated_total', 90)
            ->assertJsonPath('itemized_scoring.max_points', 100);

        $this->assertSame(['PARTIAL', 'PARTIAL'],
            $submission->deterministicChecks()->orderBy('id')->pluck('evaluation_status')->all());
        $query = http_build_query(['cycle_id' => $ctx['cycle']->id, 'exam_id' => $ctx['exam']->id]);
        $this->actingAs($ctx['student'], 'api')
            ->getJson("/api/results/student/{$ctx['student']->id}/summary?{$query}")
            ->assertOk()
            ->assertJsonPath('is_released', false)
            ->assertJsonPath('competencies.0.criteria', [])
            ->assertJsonPath('competencies.0.itemized_scoring', null)
            ->assertJsonPath('competencies.0.score', null);

        // Release official result as assigned Proctor
        $this->actingAs($ctx['proctor'], 'api')
            ->postConfirmedRelease("/api/proctor/students/{$ctx['student']->id}/release", [
                'cycle_id' => $ctx['cycle']->id,
                'exam_id'  => $ctx['exam']->id,
            ])
            ->assertOk()
            ->assertJsonPath('released_count', 1);

        // Student views released summary and sees assessment cycle, category, criterion, description, awarded_points, max_points, criterion_feedback, and calculated_total
        $summary = $this->actingAs($ctx['student'], 'api')
            ->getJson("/api/results/student/{$ctx['student']->id}/summary?{$query}")
            ->assertOk()
            ->assertJsonPath('is_released', true)
            ->assertJsonPath('assessment_cycle', $ctx['cycle']->school_year_label)
            ->assertJsonPath('department.code', 'CBA')
            ->assertJsonPath('program.code', 'BSBA')
            ->assertJsonPath('competencies.0.calculated_total', 90)
            ->assertJsonPath('competencies.0.max_score', 100)
            ->assertJsonPath('competencies.0.criteria.0.assessment_cycle', $ctx['cycle']->school_year_label)
            ->assertJsonPath('competencies.0.criteria.0.category', 'Spreadsheet')
            ->assertJsonPath('competencies.0.criteria.0.criterion', 'Dynamic Lookup & Financial Formulas')
            ->assertJsonPath('competencies.0.criteria.0.description', 'Accurate use of VLOOKUP, XLOOKUP, and IF formulas.')
            ->assertJsonPath('competencies.0.criteria.0.awarded_points', 38)
            ->assertJsonPath('competencies.0.criteria.0.max_points', 40)
            ->assertJsonPath('competencies.0.criteria.0.criterion_feedback', 'Formulas are accurate with one minor cell reference issue.');

        $this->assertCount(2, $summary->json('competencies.0.criteria'));
    }

    public function test_history_of_edits_records_criterion_adjustments_and_preserves_append_only_events(): void
    {
        $ctx = $this->createMultiCriterionContext('CCIS', 'College of Computing and Information Sciences', 'BSIT', 'BS Information Technology');
        $submission = $ctx['submission'];
        $criteria = $ctx['criteria'];

        // Adjustment without justification fails validation
        $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $criteria[0]->id, 'awarded_points' => 39],
                    ['criterion_id' => $criteria[1]->id, 'awarded_points' => 50],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['remark']);

        // First adjustment: Criterion 1 (35 -> 39), Criterion 2 unchanged (50 -> 50)
        $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$submission->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $criteria[0]->id, 'awarded_points' => 39, 'criterion_feedback' => 'Verified lookup formula syntax.'],
                    ['criterion_id' => $criteria[1]->id, 'awarded_points' => 50, 'criterion_feedback' => 'Matches baseline.'],
                ],
                'justification'       => 'Awarded 4 additional points on Criterion 1 after verifying XLOOKUP fallback formula.',
                'supporting_evidence' => 'Cell E12 formula audit log.',
            ])
            ->assertOk()
            ->assertJsonPath('final_score.final_score', 89);

        // Second adjustment: Criterion 1 (39 -> 40) and Criterion 2 (50 -> 55)
        $this->actingAs($ctx['proctor'], 'api')
            ->putJson("/api/proctor/submissions/{$submission->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $criteria[0]->id, 'awarded_points' => 40, 'criterion_feedback' => 'Full marks after re-check.'],
                    ['criterion_id' => $criteria[1]->id, 'awarded_points' => 55, 'criterion_feedback' => 'Pivot table formatting confirmed.'],
                ],
                'justification'       => 'Updated both criteria following rubric calibration review.',
                'supporting_evidence' => 'Calibration sheet ref #CAL-09',
            ])
            ->assertOk()
            ->assertJsonPath('final_score', 95);

        // Verify append-only history contains all 3 criterion adjustment events in chronological order
        $historyResp = $this->actingAs($ctx['proctor'], 'api')
            ->getJson("/api/proctor/submissions/{$submission->id}/score-history")
            ->assertOk();

        $entries = $historyResp->json('data');
        $this->assertCount(3, $entries);

        // Chronological append-only history: first event is Criterion 1 (35 -> 39), followed by Criterion 1 (39 -> 40) and Criterion 2 (50 -> 55)
        $this->assertEquals(35, $entries[0]['previous_score']);
        $this->assertEquals(39, $entries[0]['new_score']);
        $this->assertSame('Awarded 4 additional points on Criterion 1 after verifying XLOOKUP fallback formula.', $entries[0]['justification']);
        $this->assertSame('Cell E12 formula audit log.', $entries[0]['supporting_evidence']);

        $this->assertNotNull($entries[1]['criterion_id']);
        $this->assertEquals(39, $entries[1]['previous_score']);
        $this->assertEquals(40, $entries[1]['new_score']);
        $this->assertSame($ctx['proctor']->name, $entries[1]['evaluator']['name']);
        $this->assertNotEmpty($entries[1]['timestamp']);
        $this->assertSame('Updated both criteria following rubric calibration review.', $entries[1]['justification']);
        $this->assertSame('Calibration sheet ref #CAL-09', $entries[1]['supporting_evidence']);

        $this->assertEquals(50, $entries[2]['previous_score']);
        $this->assertEquals(55, $entries[2]['new_score']);

        // Verify database immutability guard prevents overwriting or deleting historical adjustment rows
        $firstRecord = ScoreAdjustmentHistory::firstOrFail();
        $this->expectException(LogicException::class);
        $firstRecord->update(['new_score' => 10]);
    }

    public function test_user_role_separation_across_student_proctor_edp_dean_and_program_chair(): void
    {
        $ccis = $this->createMultiCriterionContext('CCIS', 'College of Computing and Information Sciences', 'BSIT', 'BS Information Technology');
        $cba = $this->createMultiCriterionContext('CBA', 'College of Business Administration', 'BSBA', 'BS Business Administration');

        $edpUser = User::create([
            'name'     => 'EDP System Specialist',
            'email'    => 'edp@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'edp',
        ]);

        $ccisDean = User::create([
            'name'          => 'CCIS Dean',
            'email'         => 'dean.ccis@saras.test',
            'password'      => Hash::make('password123'),
            'role'          => 'dean',
            'department_id' => $ccis['department']->id,
        ]);
        UserAccessScope::create([
            'user_id'       => $ccisDean->id,
            'department_id' => $ccis['department']->id,
            'scope_level'   => 'department',
        ]);

        $bsitChair = User::create([
            'name'          => 'BSIT Program Chair',
            'email'         => 'chair.bsit@saras.test',
            'password'      => Hash::make('password123'),
            'role'          => 'program_chair',
            'department_id' => $ccis['department']->id,
            'program_id'    => $ccis['program']->id,
        ]);

        // 1. EDP personnel can manage technical accounts and academic structure, but CANNOT award or confirm grades
        $this->actingAs($edpUser, 'api')
            ->getJson('/api/admin/users')
            ->assertOk();

        $this->actingAs($edpUser, 'api')
            ->postJson("/api/proctor/submissions/{$ccis['submission']->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $ccis['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $ccis['criteria'][1]->id, 'awarded_points' => 50],
                ],
            ])
            ->assertForbidden();

        $this->actingAs($edpUser, 'api')
            ->postJson("/api/submissions/{$ccis['submission']->id}/confirm-score", [
                'criteria_scores' => [
                    ['criterion_id' => $ccis['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $ccis['criteria'][1]->id, 'awarded_points' => 50],
                ],
            ])
            ->assertForbidden();

        // 2. Proctor can validate assigned CCIS submission, but gets 403 on unassigned CBA submission
        $this->actingAs($ccis['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$cba['submission']->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $cba['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $cba['criteria'][1]->id, 'awarded_points' => 50],
                ],
            ])
            ->assertForbidden();

        // 3. Students can view their own submission, but get 403 on another student's submission
        $this->actingAs($ccis['student'], 'api')
            ->getJson("/api/submissions/{$ccis['submission']->id}")
            ->assertOk();

        $this->actingAs($ccis['student'], 'api')
            ->getJson("/api/submissions/{$cba['submission']->id}")
            ->assertForbidden();

        // 4. CCIS Dean & BSIT Chair can view CCIS oversight analytics, cannot view CBA analytics, and cannot award grades
        $this->actingAs($ccisDean, 'api')
            ->getJson("/api/analytics/exam/{$ccis['exam']->id}/overview")
            ->assertOk();

        $this->actingAs($bsitChair, 'api')
            ->getJson("/api/analytics/exam/{$ccis['exam']->id}/overview")
            ->assertOk();

        $this->actingAs($ccisDean, 'api')
            ->getJson("/api/analytics/exam/{$cba['exam']->id}/overview")
            ->assertForbidden();

        $this->actingAs($bsitChair, 'api')
            ->getJson("/api/analytics/exam/{$cba['exam']->id}/overview")
            ->assertForbidden();

        $this->actingAs($ccisDean, 'api')
            ->postJson("/api/proctor/submissions/{$ccis['submission']->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $ccis['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $ccis['criteria'][1]->id, 'awarded_points' => 50],
                ],
            ])
            ->assertForbidden();
    }

    public function test_analytics_and_privacy_aware_ranking_with_ties_and_trends(): void
    {
        config(['saras.allow_synthetic_ranking' => true]);
        $ctx = $this->createMultiCriterionContext('CCIS', 'College of Computing and Information Sciences', 'BSIT', 'BS Information Technology');
        $exam = $ctx['exam'];
        $cycle = $ctx['cycle'];

        // Confirm and release Student 1 (assigned to Proctor 1) with 85% (35 + 50)
        $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/proctor/submissions/{$ctx['submission']->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $ctx['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $ctx['criteria'][1]->id, 'awarded_points' => 50],
                ],
            ])
            ->assertOk();
        $this->actingAs($ctx['proctor'], 'api')
            ->postConfirmedRelease("/api/proctor/students/{$ctx['student']->id}/release", [
                'cycle_id' => $cycle->id,
                'exam_id'  => $exam->id,
            ])
            ->assertOk();

        // Create Student 2 assigned to Proctor 2 with tied 85% score (35 + 50)
        $proctor2 = User::create([
            'name'     => 'Proctor Two',
            'email'    => 'proctor2@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'proctor',
        ]);
        $student2 = User::create([
            'name'       => 'Peer Student Two',
            'email'      => 'student2@saras.test',
            'student_id' => '2022-09999',
            'password'   => Hash::make('password123'),
            'role'       => 'student',
        ]);
        StudentRevalidaAssignment::create([
            'student_id'        => $student2->id,
            'revalida_cycle_id' => $cycle->id,
            'status'            => 'assigned',
            'assigned_by'       => $ctx['admin']->id,
        ]);
        RoomAssignment::create([
            'student_id'      => $student2->student_id,
            'student_name'    => $student2->name,
            'exam_id'         => $exam->id,
            'student_user_id' => $student2->id,
            'proctor_user_id' => $proctor2->id,
            'room_id'         => $ctx['room']->id,
            'seat_number'     => 'PC-02',
        ]);
        $sub2 = Submission::create([
            'student_id'     => $student2->id,
            'exam_id'        => $exam->id,
            'rubric_id'      => $ctx['rubric']->id,
            'rubric_version' => 1,
            'skill_area'     => 'spreadsheet',
            'status'         => 'provisional',
            'submitted_at'   => now(),
        ]);
        SubmissionFile::create([
            'submission_id' => $sub2->id,
            'file_name'     => 'sheet2.xlsx',
            'file_path'     => 'submissions/' . $sub2->id . '/sheet2.xlsx',
            'file_type'     => 'xlsx',
            'file_size'     => 1024,
        ]);
        $this->actingAs($proctor2, 'api')
            ->postJson("/api/proctor/submissions/{$sub2->id}/review", [
                'criteria_scores' => [
                    ['criterion_id' => $ctx['criteria'][0]->id, 'awarded_points' => 35],
                    ['criterion_id' => $ctx['criteria'][1]->id, 'awarded_points' => 50],
                ],
                'justification' => 'Confirmed initial rubric evaluation for Student 2.',
            ])
            ->assertOk();
        $this->actingAs($proctor2, 'api')
            ->postConfirmedRelease("/api/proctor/students/{$student2->id}/release", [
                'cycle_id' => $cycle->id,
                'exam_id'  => $exam->id,
            ])
            ->assertOk();

        // Check overview analytics as Dean
        $dean = User::create([
            'name'          => 'CCIS Oversight Dean',
            'email'         => 'oversight.dean@saras.test',
            'password'      => Hash::make('password123'),
            'role'          => 'dean',
            'department_id' => $ctx['department']->id,
        ]);

        $this->actingAs($dean, 'api')
            ->getJson("/api/analytics/exam/{$exam->id}/overview")
            ->assertOk()
            ->assertJsonPath('avg_score', 85)
            ->assertJsonPath('median_score', 85)
            ->assertJsonPath('completion.assigned_students', 2)
            ->assertJsonPath('completion.completed_students', 2)
            ->assertJsonPath('completion.completion_rate_pct', 100)
            ->assertJsonStructure([
                'processing_status_breakdown' => ['submitted', 'provisional', 'graded', 'released', 'grading_failed'],
                'error_counts' => ['grading_failed_submissions', 'check_errors', 'unresolved_criteria_submissions', 'total_errors'],
            ]);

        // Check skill distributions
        $this->actingAs($dean, 'api')
            ->getJson("/api/analytics/exam/{$exam->id}/by-skill")
            ->assertOk()
            ->assertJsonPath('spreadsheet.count', 2)
            ->assertJsonPath('spreadsheet.avg_score', 85)
            ->assertJsonPath('spreadsheet.median_score', 85)
            ->assertJsonPath('spreadsheet.distribution.85_100', 2);

        // Check approved trends
        $this->actingAs($dean, 'api')
            ->getJson('/api/analytics/trends')
            ->assertOk()
            ->assertJsonPath('trends.0.exam_id', $exam->id)
            ->assertJsonPath('trends.0.approved_count', 2)
            ->assertJsonPath('trends.0.avg_score', 85);

        // Check privacy-aware cohort ranking as Proctor 1: sees own student's name and masked peer name, both tied at rank 1
        $cohortRank = $this->actingAs($ctx['proctor'], 'api')
            ->getJson("/api/analytics/exam/{$exam->id}/ranking?scope=cohort")
            ->assertOk()
            ->assertJsonPath('tie_rule', 'standard_competition')
            ->assertJsonPath('visibility_mode', 'cohort_privacy_masked')
            ->assertJsonPath('eligible_count', 2)
            ->assertJsonPath('ranking.0.rank', 1)
            ->assertJsonPath('ranking.0.is_tied', true)
            ->assertJsonPath('ranking.0.is_masked', false)
            ->assertJsonPath('ranking.1.rank', 1)
            ->assertJsonPath('ranking.1.is_tied', true)
            ->assertJsonPath('ranking.1.is_masked', true);

        $this->assertStringStartsWith('Examinee (', $cohortRank->json('ranking.1.student_name'));
        $this->assertNull($cohortRank->json('ranking.1.student_id'));
    }

    public function test_rubric_versioning_preserves_historical_submission_version_when_rubric_is_edited(): void
    {
        $ctx = $this->createMultiCriterionContext('COE', 'College of Engineering', 'BSCPE', 'BS Computer Engineering');
        $rubricV1 = $ctx['rubric'];
        $submission = $ctx['submission'];

        $this->assertSame(1, (int) $rubricV1->version);
        $this->assertSame($rubricV1->id, (int) $submission->rubric_id);

        // Edit criteria on a rubric already referenced by a submission -> creates version 2 without mutating version 1
        $updatedCriteria = [
            [
                'skill_type'     => 'spreadsheet',
                'criterion_code' => 'SPR-V2-01',
                'criteria'       => 'Updated Engineering Modeling Criterion',
                'description'    => 'New version criterion description',
                'eval_type'      => 'deterministic',
                'weight'         => 100,
                'max_points'     => 100,
            ],
        ];

        $resp = $this->actingAs($ctx['proctor'], 'api')
            ->postJson("/api/rubrics/{$rubricV1->id}/criteria/bulk", ['criteria' => $updatedCriteria])
            ->assertOk()
            ->assertJsonPath('version', 2)
            ->assertJsonPath('status', 'draft');

        $newRubricId = $resp->json('id');
        $this->assertNotEquals($rubricV1->id, $newRubricId);

        // Original rubric v1 still has its 2 criteria and status 'approved'
        $this->assertSame('approved', $rubricV1->fresh()->status);
        $this->assertCount(2, $rubricV1->fresh()->criteria);

        // Existing submission remains pinned to rubric v1
        $this->assertSame($rubricV1->id, (int) $submission->fresh()->rubric_id);
        $this->assertSame(1, (int) $submission->fresh()->rubric_version);
    }

    private function createMultiCriterionContext(
        string $deptCode,
        string $deptName,
        string $progCode,
        string $progName
    ): array {
        $department = Department::updateOrCreate(
            ['code' => $deptCode],
            ['name' => $deptName, 'is_active' => true]
        );
        $program = Program::updateOrCreate(
            ['code' => $progCode],
            ['department_id' => $department->id, 'name' => $progName, 'is_active' => true]
        );
        $course = Course::updateOrCreate(
            ['program_id' => $program->id, 'code' => $progCode . '-REV401'],
            ['name' => $progName . ' Capstone Revalida', 'year_level' => '4th Year', 'semester' => '2nd Semester', 'is_active' => true]
        );

        $admin = User::where('role', 'admin')->first() ?? User::create([
            'name'     => 'Platform Admin',
            'email'    => 'admin@saras.test',
            'password' => Hash::make('password123'),
            'role'     => 'admin',
        ]);

        $proctor = User::create([
            'name'          => "{$deptCode} Assigned Proctor",
            'email'         => strtolower($deptCode) . '.proctor.' . uniqid() . '@saras.test',
            'password'      => Hash::make('password123'),
            'role'          => 'proctor',
            'department_id' => $department->id,
            'program_id'    => $program->id,
        ]);

        $student = User::create([
            'name'          => "{$deptCode} Student Candidate",
            'email'         => strtolower($deptCode) . '.student.' . uniqid() . '@saras.test',
            'student_id'    => $deptCode . '-' . rand(1000, 9999),
            'password'      => Hash::make('password123'),
            'role'          => 'student',
            'department_id' => $department->id,
            'program_id'    => $program->id,
        ]);

        $cycle = RevalidaCycle::create([
            'school_year_label' => "SY 2026-2027 ({$deptCode})",
            'status'            => 'active',
            'is_active'         => true,
        ]);

        $exam = Exam::create([
            'revalida_cycle_id' => $cycle->id,
            'department_id'     => $department->id,
            'program_id'        => $program->id,
            'course_id'         => $course->id,
            'name'              => "{$progCode} Practical Assessment",
            'code'              => 'EXAM-' . $deptCode . '-' . strtoupper(substr(uniqid(), -4)),
            'year_level'        => '4th Year',
            'semester'          => '2nd Semester',
            'status'            => 'active',
            'created_by'        => $admin->id,
        ]);

        ExamSkill::create([
            'exam_id'          => $exam->id,
            'skill_type'       => 'spreadsheet',
            'task_description' => 'Spreadsheet Modeling',
            'enabled'          => true,
        ]);

        $rubric = Rubric::create([
            'exam_id'    => $exam->id,
            'name'       => "{$progCode} Official Rubric",
            'title'      => "{$progCode} Official Rubric",
            'version'    => 1,
            'status'     => 'approved',
            'created_by' => $admin->id,
        ]);

        $c1 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'spreadsheet',
            'criterion_code' => 'SPR-01',
            'criteria'       => 'Dynamic Lookup & Financial Formulas',
            'description'    => 'Accurate use of VLOOKUP, XLOOKUP, and IF formulas.',
            'eval_type'      => 'deterministic',
            'weight'         => 40,
            'max_points'     => 40,
            'sort_order'     => 1,
        ]);

        $c2 = RubricCriterion::create([
            'rubric_id'      => $rubric->id,
            'skill_type'     => 'spreadsheet',
            'criterion_code' => 'SPR-02',
            'criteria'       => 'Model Organization & Analytical Summary',
            'description'    => 'Clarity of financial model layout and summary tables.',
            'eval_type'      => 'ai_assisted',
            'weight'         => 60,
            'max_points'     => 60,
            'sort_order'     => 2,
        ]);

        StudentRevalidaAssignment::create([
            'student_id'        => $student->id,
            'revalida_cycle_id' => $cycle->id,
            'status'            => 'assigned',
            'assigned_by'       => $admin->id,
        ]);

        $room = Room::create(['name' => "{$deptCode} Lab 1", 'capacity' => 30]);
        RoomAssignment::create([
            'student_id'      => $student->student_id,
            'student_name'    => $student->name,
            'exam_id'         => $exam->id,
            'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id,
            'room_id'         => $room->id,
            'seat_number'     => 'PC-01',
        ]);

        $submission = Submission::create([
            'student_id'     => $student->id,
            'exam_id'        => $exam->id,
            'rubric_id'      => $rubric->id,
            'rubric_version' => 1,
            'skill_area'     => 'spreadsheet',
            'status'         => 'provisional',
            'submitted_at'   => now(),
        ]);

        SubmissionFile::create([
            'submission_id' => $submission->id,
            'file_name'     => 'model.xlsx',
            'file_path'     => 'submissions/' . $submission->id . '/model.xlsx',
            'file_type'     => 'xlsx',
            'file_size'     => 2048,
        ]);

        DeterministicCheck::create([
            'submission_id'       => $submission->id,
            'rubric_criterion_id' => $c1->id,
            'criterion_code'      => 'SPR-01',
            'eval_type'           => 'deterministic',
            'evaluation_status'   => 'PARTIAL',
            'check_type'          => 'spreadsheet_rubric',
            'passed'              => true,
            'score'               => 35,
            'max_score'           => 40,
            'details'             => ['criterion' => $c1->criteria, 'description' => $c1->description, 'message' => 'Baseline deterministic check.'],
        ]);

        DeterministicCheck::create([
            'submission_id'        => $submission->id,
            'rubric_criterion_id'  => $c2->id,
            'criterion_code'       => 'SPR-02',
            'eval_type'            => 'ai_assisted',
            'evaluation_status'    => 'PARTIAL',
            'check_type'           => 'spreadsheet_rubric',
            'passed'               => true,
            'score'                => 50,
            'max_score'            => 60,
            'ai_recommended_score' => 50,
            'details'              => ['criterion' => $c2->criteria, 'description' => $c2->description, 'ai_rationale' => 'Provisional AI evaluation.'],
        ]);

        FinalScore::create([
            'submission_id'    => $submission->id,
            'rubric_id'        => $rubric->id,
            'rubric_version'   => 1,
            'rubric_score'     => 35,
            'ai_score'         => 50,
            'final_score'      => 85,
            'max_points'       => 100,
            'percentage_score' => 85,
            'status'           => 'provisional',
        ]);

        \App\Support\ItemizedScores::syncFromDeterministicChecks($submission);

        return [
            'department' => $department,
            'program'    => $program,
            'course'     => $course,
            'admin'      => $admin,
            'proctor'    => $proctor,
            'student'    => $student,
            'cycle'      => $cycle,
            'exam'       => $exam,
            'rubric'     => $rubric,
            'criteria'   => [$c1, $c2],
            'room'       => $room,
            'submission' => $submission,
        ];
    }
}
