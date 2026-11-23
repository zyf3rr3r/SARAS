<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\User;
use App\Services\EvaluationOrchestratorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExamRubricApprovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_year_four_exam_requires_admin_rubric_approval_before_activation(): void
    {
        $admin = User::create([
            'name' => 'Rubric Admin',
            'email' => 'rubric-admin@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'admin',
        ]);
        $this->actingAs($admin, 'api');

        $response = $this->postJson('/api/exams', [
            'name' => 'Year 4 Web Practical',
            'code' => 'WEB-RUBRIC-TEST',
            'year_level' => '4th Year',
            'status' => 'active',
        ])->assertCreated()->assertJsonPath('status', 'draft');

        $examId = $response->json('id');
        $exam = Exam::with('skills', 'rubrics.criteria')->findOrFail($examId);
        $this->assertEqualsCanonicalizing(['spreadsheet', 'web_development'], $exam->skills->pluck('skill_type')->all());

        $rubric = $exam->rubrics->first();
        $this->assertSame('draft', $rubric->status);
        $this->assertCount(5, $rubric->criteria->where('skill_type', 'web_development'));
        $this->assertCount(3, $rubric->criteria->where('skill_type', 'spreadsheet'));
        $this->assertSame('database_integration', $rubric->criteria->firstWhere('criteria', 'Relational Database Schema & CRUD Integration')->rule_config['check']);
        $webSubmission = new Submission(['exam_id' => $examId, 'skill_area' => 'web_development']);
        $this->assertCount(0, app(EvaluationOrchestratorService::class)->getRubricCriteria($webSubmission));

        $this->postJson("/api/exams/{$examId}/activate")
            ->assertStatus(422)
            ->assertJsonPath('missing_skills.0', 'spreadsheet');

        $proctor = User::create([
            'name' => 'Rubric Proctor',
            'email' => 'rubric-proctor@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'proctor',
        ]);
        $this->actingAs($proctor, 'api');
        $this->postJson("/api/rubrics/{$rubric->id}/approve")->assertForbidden();
        $this->actingAs($admin, 'api');

        $this->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertOk()->assertJsonPath('status', 'approved');
        $this->assertCount(5, app(EvaluationOrchestratorService::class)->getRubricCriteria($webSubmission));
        $this->postJson("/api/exams/{$examId}/activate")
            ->assertOk()->assertJsonPath('exam.status', 'active');
    }

    public function test_edited_criteria_revoke_approval_and_unbalanced_rubric_cannot_be_approved(): void
    {
        $admin = User::create([
            'name' => 'Rubric Editor',
            'email' => 'rubric-editor@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'admin',
        ]);
        $this->actingAs($admin, 'api');
        $examId = $this->postJson('/api/exams', [
            'name' => 'Year 4 Review', 'code' => 'WEB-RUBRIC-EDIT', 'year_level' => '4th Year',
        ])->assertCreated()->json('id');
        $rubric = Rubric::with('criteria')->where('exam_id', $examId)->firstOrFail();

        $this->postJson("/api/rubrics/{$rubric->id}/approve")->assertOk();
        $criteria = $rubric->criteria->map(fn ($criterion) => [
            'skill_type' => $criterion->skill_type,
            'eval_type' => $criterion->eval_type,
            'criteria' => $criterion->criteria,
            'rule_config' => $criterion->rule_config,
            'weight' => $criterion->weight,
            'max_points' => $criterion->max_points,
        ])->all();
        $criteria[0]['weight'] = 10;

        $this->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])
            ->assertOk()->assertJsonPath('status', 'draft');
        $this->postJson("/api/rubrics/{$rubric->id}/approve")->assertStatus(422);
        $this->postJson("/api/exams/{$examId}/activate")->assertStatus(422);
    }

    public function test_invalid_web_request_tests_cannot_be_approved(): void
    {
        $admin = User::create([
            'name' => 'Runtime Rubric Admin',
            'email' => 'runtime-rubric-admin@saras.test',
            'password' => bcrypt('password123'),
            'role' => 'admin',
        ]);
        $this->actingAs($admin, 'api');
        $examId = $this->postJson('/api/exams', [
            'name' => 'Year 4 Runtime Review', 'code' => 'WEB-RUNTIME-REVIEW', 'year_level' => '4th Year',
        ])->assertCreated()->json('id');
        $rubric = Rubric::with('criteria')->where('exam_id', $examId)->firstOrFail();
        $criteria = $rubric->criteria->map(fn ($criterion) => [
            'skill_type' => $criterion->skill_type,
            'eval_type' => $criterion->eval_type,
            'criteria' => $criterion->criteria,
            'rule_config' => $criterion->rule_config,
            'weight' => $criterion->weight,
            'max_points' => $criterion->max_points,
        ])->all();
        foreach ($criteria as &$criterion) {
            if (($criterion['rule_config']['check'] ?? null) === 'backend_processing') {
                $criterion['rule_config']['runtime_tests'] = [[
                    'entry_file' => '../private.php',
                    'expected_output_contains' => 'Saved',
                ]];
            }
        }
        unset($criterion);

        $this->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])->assertOk();
        $this->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertStatus(422)
            ->assertJsonPath('message', 'Each PHP request test needs a submitted .php entry file name.');

        foreach ($criteria as &$criterion) {
            if (($criterion['rule_config']['check'] ?? null) === 'backend_processing') {
                $criterion['rule_config']['runtime_tests'][0]['entry_file'] = 'save.php';
                $criterion['rule_config']['expected_status'] = 'MET';
            }
        }
        unset($criterion);
        $this->postJson("/api/rubrics/{$rubric->id}/criteria/bulk", ['criteria' => $criteria])->assertOk();
        $this->postJson("/api/rubrics/{$rubric->id}/approve")
            ->assertStatus(422)
            ->assertJsonPath('message', 'Web Development scores must come from source evidence, request tests, or proctor review.');
    }
}
