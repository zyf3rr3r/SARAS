<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\SubmissionCriterionScore;
use App\Models\TestCase;
use App\Services\WebProjectRuntimeService;
use App\Support\ProctorAccess;
use App\Support\AssessmentScope;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class RubricController extends Controller
{
    private function ensureExamAllowsRubricMutation(Exam $exam): void
    {
        AssessmentScope::requireMutableExam($exam);
        abort_if(
            in_array($exam->status, ['closed', 'archived'], true),
            422,
            'Rubrics cannot be modified or approved after an examination is closed or archived.'
        );
    }

    public function index()
    {
        $user = auth('api')->user();
        abort_if(!$user || ProctorAccess::isStudent($user), 403, 'Academic rubrics and hidden test configurations are restricted to authorized evaluators.');

        $query = Rubric::with(['criteria.testCases', 'exam']);
        if (!ProctorAccess::isAdministrator($user)) {
            $query->whereIn('exam_id', ProctorAccess::rubricExamsFor($user)->select('id'));
        }
        return response()->json($query->latest()->get());
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'exam_id'  => 'required|exists:exams,id',
            'name'     => 'nullable|string',
            'criteria' => 'nullable|array',
            'criteria.*.skill_type' => ['required', Rule::in(AssessmentScope::mutableCompetencies())],
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $user = auth('api')->user();
        $exam = Exam::findOrFail($request->exam_id);
        abort_unless(
            $user && ProctorAccess::canEditRubrics($user, $exam),
            403,
            'Only assigned Proctor Evaluators or explicitly authorized Deans/Program Chairs may create academic rubrics.'
        );
        $this->ensureExamAllowsRubricMutation($exam);

        return DB::transaction(function () use ($exam, $request, $user) {
            $exam = Exam::whereKey($exam->id)->lockForUpdate()->firstOrFail();
            $this->ensureExamAllowsRubricMutation($exam);
            $version = ((int) $exam->rubrics()->max('version')) + 1;
            $rubric = Rubric::create([
                'exam_id'    => $request->exam_id,
                'name'       => $request->name ?? 'Standard Assessment Rubric',
                'created_by' => $user->id,
                'version'    => $version,
                'status'     => 'draft',
            ]);

            if ($request->has('criteria')) {
                foreach ($request->criteria as $criterionData) {
                    $testCases = $criterionData['test_cases'] ?? ($criterionData['testCases'] ?? []);
                    unset($criterionData['test_cases'], $criterionData['testCases']);

                    $criterion = RubricCriterion::create(array_merge($criterionData, ['rubric_id' => $rubric->id]));

                    if (!empty($testCases) && is_array($testCases)) {
                        foreach ($testCases as $tc) {
                            TestCase::create([
                                'rubric_criterion_id' => $criterion->id,
                                'input'               => $tc['input'] ?? '',
                                'expected_output'     => $tc['expected_output'] ?? '',
                                'is_hidden'           => (bool)($tc['is_hidden'] ?? false),
                                'points'              => (float)($tc['points'] ?? 10.0),
                                'description'         => $tc['description'] ?? null,
                            ]);
                        }
                    }
                }
            }

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'rubric_created',
                'resource_type' => 'Rubric',
                'resource_id'   => $rubric->id,
                'new_values'    => ['exam_id' => $exam->id, 'version' => $version, 'status' => 'draft'],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return response()->json($rubric->load('criteria.testCases'), 201);
        });
    }

    public function show($id)
    {
        $rubric = Rubric::with(['criteria.testCases', 'exam'])->findOrFail($id);
        $user = auth('api')->user();
        abort_unless($user && ProctorAccess::canViewRubric($user, $rubric->exam), 403, 'You do not have access to this rubric.');
        return response()->json($rubric);
    }

    public function update(Request $request, $id)
    {
        $user = auth('api')->user();
        $rubric = Rubric::with('exam')->findOrFail($id);
        abort_unless(
            $user && ProctorAccess::canEditRubrics($user, $rubric->exam),
            403,
            'Only assigned Proctor Evaluators or explicitly authorized Deans/Program Chairs may update academic rubrics.'
        );
        $this->ensureExamAllowsRubricMutation($rubric->exam);

        return DB::transaction(function () use ($rubric, $user, $request) {
            $exam = Exam::whereKey($rubric->exam_id)->lockForUpdate()->firstOrFail();
            $this->ensureExamAllowsRubricMutation($exam);
            $rubric = Rubric::whereKey($rubric->id)->lockForUpdate()->firstOrFail();
            $this->ensureMutableCompetencies($rubric);
            $oldValues = $rubric->only(['name', 'status', 'version', 'approved_by', 'approved_at']);

            if ($this->isImmutable($rubric)) {
                $draft = $this->newDraft($rubric, $user->id);
                foreach ($rubric->criteria()->with('testCases')->get() as $criterion) {
                    $copy = $criterion->replicate();
                    $copy->rubric_id = $draft->id;
                    $copy->save();
                    foreach ($criterion->testCases as $testCase) {
                        $testCopy = $testCase->replicate();
                        $testCopy->rubric_criterion_id = $copy->id;
                        $testCopy->save();
                    }
                }
                $rubric = $draft;
            }
            $rubric->update($request->only(['name']));

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'rubric_updated',
                'resource_type' => 'Rubric',
                'resource_id'   => $rubric->id,
                'old_values'    => $oldValues,
                'new_values'    => $rubric->fresh()->only(['name', 'status', 'version', 'approved_by', 'approved_at']),
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return response()->json($rubric->load('criteria.testCases'));
        });
    }

    private function isImmutable(Rubric $rubric): bool
    {
        return $rubric->status !== 'draft'
            || Submission::where('rubric_id', $rubric->id)->exists()
            || SubmissionCriterionScore::where('rubric_id', $rubric->id)->exists();
    }

    private function ensureMutableCompetencies(Rubric $rubric): void
    {
        abort_if($rubric->criteria()->whereNotIn('skill_type', AssessmentScope::mutableCompetencies())->exists(), 422, 'This rubric contains a historical competency and is read-only.');
    }

    private function newDraft(Rubric $rubric, int $userId): Rubric
    {
        return Rubric::create([
            'exam_id' => $rubric->exam_id,
            'name' => $rubric->name,
            'title' => $rubric->title,
            'created_by' => $userId,
            'version' => ((int) Rubric::where('exam_id', $rubric->exam_id)->max('version')) + 1,
            'status' => 'draft',
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $user = auth('api')->user();
        $rubric = Rubric::with('exam')->findOrFail($id);
        abort_unless(
            $user && ProctorAccess::canEditRubrics($user, $rubric->exam),
            403,
            'Only assigned Proctor Evaluators or explicitly authorized Deans/Program Chairs may delete academic rubrics.'
        );
        $this->ensureExamAllowsRubricMutation($rubric->exam);

        $this->ensureMutableCompetencies($rubric);
        abort_if($this->isImmutable($rubric), 422, 'Only unused draft rubrics may be deleted.');

        $rubric->delete();

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => 'rubric_deleted',
            'resource_type' => 'Rubric',
            'resource_id'   => (int) $id,
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json(['message' => 'Rubric deleted']);
    }

    public function templates()
    {
        $user = auth('api')->user();
        abort_if(!$user || ProctorAccess::isStudent($user), 403, 'Rubric templates and hidden test cases are restricted to authorized evaluators.');

        return response()->json($this->templateDefinitions());
    }

    public function fromTemplate(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'exam_id'     => 'required|exists:exams,id',
            'template_id' => 'required|string',
            'name'        => 'nullable|string|max:255',
        ]);
        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        $user = auth('api')->user();
        $exam = Exam::findOrFail($request->exam_id);
        abort_unless(
            $user && ProctorAccess::canEditRubrics($user, $exam),
            403,
            'Only assigned Proctor Evaluators or explicitly authorized Deans/Program Chairs may create rubrics from templates.'
        );
        $this->ensureExamAllowsRubricMutation($exam);

        $template = collect($this->templateDefinitions())->firstWhere('id', (string) $request->template_id);
        if (!$template) {
            return response()->json(['message' => 'Selected rubric template was not found.'], 404);
        }

        return DB::transaction(function () use ($request, $user, $exam, $template) {
            $exam = Exam::whereKey($exam->id)->lockForUpdate()->firstOrFail();
            $this->ensureExamAllowsRubricMutation($exam);
            $nextVersion = ((int) Rubric::where('exam_id', $exam->id)->max('version')) + 1;
            $rubric = Rubric::create([
                'exam_id'    => $exam->id,
                'name'       => trim((string) ($request->name ?: $template['name'])),
                'created_by' => $user->id,
                'version'    => max(1, $nextVersion),
                'status'     => 'draft',
            ]);

            foreach ($template['criteria'] as $index => $criterionData) {
                $testCases = $criterionData['test_cases'] ?? [];
                $criterion = RubricCriterion::create([
                    'rubric_id'   => $rubric->id,
                    'skill_type'  => $template['skill_type'],
                    'criteria'    => $criterionData['criteria'],
                    'description' => $criterionData['description'] ?? null,
                    'eval_type'   => $criterionData['eval_type'] ?? 'deterministic',
                    'weight'      => $criterionData['weight'] ?? 0,
                    'max_points'  => $criterionData['max_points'] ?? 0,
                    'rule_config' => $criterionData['rule_config'] ?? null,
                    'sort_order'  => $index + 1,
                ]);

                foreach ($testCases as $tc) {
                    TestCase::create([
                        'rubric_criterion_id' => $criterion->id,
                        'input'               => $tc['input'] ?? '',
                        'expected_output'     => $tc['expected_output'] ?? '',
                        'is_hidden'           => (bool) ($tc['is_hidden'] ?? false),
                        'points'              => (float) ($tc['points'] ?? 10.0),
                        'description'         => $tc['description'] ?? null,
                    ]);
                }
            }

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'rubric_created_from_template',
                'resource_type' => 'Rubric',
                'resource_id'   => $rubric->id,
                'exam_id'       => $exam->id,
                'new_values'    => ['template_id' => $template['id'], 'version' => $rubric->version, 'status' => 'draft'],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return response()->json($rubric->load('criteria.testCases'), 201);
        });
    }

    private function templateDefinitions(): array
    {
        return [
            [
                'id'         => 'programming_comprehensive',
                'name'       => 'Programming Practical Exam (Data Structures & OOP)',
                'skill_type' => 'programming',
                'criteria'   => [
                    [
                        'criteria'    => 'Input/Output Test Suites',
                        'description' => 'Automated test suite execution via sandbox runner',
                        'eval_type'   => 'deterministic',
                        'weight'      => 40,
                        'max_points'  => 40,
                        'test_cases'  => [
                            ['input' => "5\n3", 'expected_output' => "8", 'description' => 'Standard addition test case', 'points' => 20, 'is_hidden' => false],
                            ['input' => "-1\n10", 'expected_output' => "9", 'description' => 'Negative number boundary test case', 'points' => 20, 'is_hidden' => true],
                        ],
                    ],
                    [
                        'criteria'    => 'Syntax Compilation & Standards',
                        'description' => 'Zero syntax errors and language compliance',
                        'eval_type'   => 'deterministic',
                        'weight'      => 20,
                        'max_points'  => 20,
                        'rule_config' => ['require_functions' => true],
                    ],
                    [
                        'criteria'    => 'Algorithmic Efficiency & Code Quality',
                        'description' => 'AI rubric evaluation of algorithmic structure, time complexity, and clean architecture',
                        'eval_type'   => 'ai_assisted',
                        'weight'      => 30,
                        'max_points'  => 30,
                    ],
                    [
                        'criteria'    => 'Documentation & Comments',
                        'description' => 'Docstrings and method explanations',
                        'eval_type'   => 'manual',
                        'weight'      => 10,
                        'max_points'  => 10,
                    ]
                ]
            ],
            [
                'id'         => 'spreadsheet_advanced',
                'name'       => 'Spreadsheet Financial & Data Modeling',
                'skill_type' => 'spreadsheet',
                'criteria'   => [
                    [
                        'criteria'    => 'Required Lookup & Logical Formulas',
                        'description' => 'Verification of VLOOKUP/XLOOKUP, IF/SUMIF formulas',
                        'eval_type'   => 'deterministic',
                        'weight'      => 40,
                        'max_points'  => 40,
                        'rule_config' => ['required_formulas' => ['SUM', 'AVERAGE', 'IF', 'VLOOKUP'], 'min_rows' => 10],
                    ],
                    [
                        'criteria'    => 'Data Visualization & Charts',
                        'description' => 'Verification of embedded charts/graphs',
                        'eval_type'   => 'deterministic',
                        'weight'      => 20,
                        'max_points'  => 20,
                        'rule_config' => ['require_chart' => true],
                    ],
                    [
                        'criteria'    => 'Model Organization & Formatting',
                        'description' => 'Visual hierarchy, cell styles, and clarity',
                        'eval_type'   => 'ai_assisted',
                        'weight'      => 40,
                        'max_points'  => 40,
                    ]
                ]
            ],
            [
                'id'         => 'database_normalization',
                'name'       => 'Database Schema Design & Querying',
                'skill_type' => 'database',
                'criteria'   => [
                    [
                        'criteria'    => 'Relational Schema & Foreign Keys',
                        'description' => 'Verification of normalized CREATE TABLE statements and foreign key constraints',
                        'eval_type'   => 'deterministic',
                        'weight'      => 40,
                        'max_points'  => 40,
                        'rule_config' => ['required_tables' => ['students', 'courses', 'enrollments'], 'require_foreign_keys' => true],
                    ],
                    [
                        'criteria'    => 'Complex Data Queries (JOINs & Aggregation)',
                        'description' => 'SELECT queries with JOINs and GROUP BY clauses',
                        'eval_type'   => 'deterministic',
                        'weight'      => 30,
                        'max_points'  => 30,
                        'rule_config' => ['required_queries' => ['SELECT', 'JOIN']],
                    ],
                    [
                        'criteria'    => 'Query Optimization & Schema Quality',
                        'description' => 'Index suitability, data types, and normal forms',
                        'eval_type'   => 'ai_assisted',
                        'weight'      => 30,
                        'max_points'  => 30,
                    ]
                ]
            ],
            [
                'id'         => 'word_technical_report',
                'name'       => 'Word Technical Report & Documentation',
                'skill_type' => 'word',
                'criteria'   => [
                    [
                        'criteria'    => 'Document Structure & Sections',
                        'description' => 'Verification of Introduction, Methodology, and Conclusion headings',
                        'eval_type'   => 'deterministic',
                        'weight'      => 35,
                        'max_points'  => 35,
                        'rule_config' => [
                            'required_headings' => ['Introduction', 'Methodology', 'Results', 'Conclusion'],
                            'min_words'         => 150,
                            'min_paragraphs'    => 4
                        ],
                    ],
                    [
                        'criteria'    => 'Technical Substance & Coherence',
                        'description' => 'AI assessment of technical depth and readability',
                        'eval_type'   => 'ai_assisted',
                        'weight'      => 45,
                        'max_points'  => 45,
                    ],
                    [
                        'criteria'    => 'Visual Formatting & Consistency',
                        'description' => 'Font hierarchy and margin formatting',
                        'eval_type'   => 'manual',
                        'weight'      => 20,
                        'max_points'  => 20,
                    ]
                ]
            ],
        ];
    }

    public function bulkCriteria(Request $request, $id)
    {
        $user = auth('api')->user();
        $rubric = Rubric::with('exam')->findOrFail($id);
        abort_unless(
            $user && ProctorAccess::canEditRubrics($user, $rubric->exam),
            403,
            'Only assigned Proctor Evaluators or explicitly authorized Deans/Program Chairs may modify rubric criteria.'
        );
        $this->ensureExamAllowsRubricMutation($rubric->exam);
        $request->validate([
            'criteria' => 'present|array',
            'criteria.*.skill_type' => ['required', Rule::in(AssessmentScope::mutableCompetencies())],
        ]);
        $criteria = $request->input('criteria');

        return DB::transaction(function () use ($request, $user, $rubric, $criteria) {
            $exam = Exam::whereKey($rubric->exam_id)->lockForUpdate()->firstOrFail();
            $this->ensureExamAllowsRubricMutation($exam);
            $rubric = Rubric::whereKey($rubric->id)->lockForUpdate()->firstOrFail();
            $this->ensureMutableCompetencies($rubric);
            if ($this->isImmutable($rubric)) {
                $targetRubric = $this->newDraft($rubric, $user->id);
            } else {
                $rubric->criteria()->delete();
                $targetRubric = $rubric;
            }

            foreach ($criteria as $criterionData) {
                $testCases = $criterionData['test_cases'] ?? ($criterionData['testCases'] ?? []);
                unset($criterionData['test_cases'], $criterionData['testCases'], $criterionData['id']);

                $criterion = RubricCriterion::create(array_merge($criterionData, ['rubric_id' => $targetRubric->id]));

                if (!empty($testCases) && is_array($testCases)) {
                    foreach ($testCases as $tc) {
                        TestCase::create([
                            'rubric_criterion_id' => $criterion->id,
                            'input'               => $tc['input'] ?? '',
                            'expected_output'     => $tc['expected_output'] ?? '',
                            'is_hidden'           => (bool)($tc['is_hidden'] ?? false),
                            'points'              => (float)($tc['points'] ?? 10.0),
                            'description'         => $tc['description'] ?? null,
                        ]);
                    }
                }
            }

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'rubric_criteria_updated',
                'resource_type' => 'Rubric',
                'resource_id'   => $targetRubric->id,
                'new_values'    => [
                    'source_rubric_id' => $rubric->id,
                    'version'          => $targetRubric->version,
                    'status'           => 'draft',
                    'criteria_count'   => count($criteria),
                ],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return response()->json($targetRubric->load('criteria.testCases'));
        });
    }

    public function approve(Request $request, $id)
    {
        $user = auth('api')->user();

        return DB::transaction(function () use ($request, $user, $id) {
            $source = Rubric::findOrFail($id);
            Exam::whereKey($source->exam_id)->lockForUpdate()->firstOrFail();
            $rubric = Rubric::whereKey($id)->lockForUpdate()->firstOrFail();
            $rubric->load(['criteria', 'exam.skills']);

            abort_unless(
                $user && ProctorAccess::canApproveRubrics($user, $rubric->exam),
                403,
                'Only assigned Proctor Evaluators or explicitly authorized Deans/Program Chairs may approve academic rubrics. EDP System Administrators cannot approve academic rubrics.'
            );
            $this->ensureExamAllowsRubricMutation($rubric->exam);
            $this->ensureMutableCompetencies($rubric);
            if ($rubric->status === 'approved') {
                return response()->json($rubric->load('criteria.testCases'));
            }
            abort_if($this->isImmutable($rubric), 422, 'Create a new draft to change this rubric.');

            $enabledSkills = $rubric->exam->skills->where('enabled', true)->pluck('skill_type')->unique();
            $groups = $rubric->criteria->groupBy('skill_type');
            if ($rubric->exam->status === 'active') {
                $alreadyApproved = $rubric->exam->rubrics()->where('status', 'approved')
                    ->whereHas('criteria', fn ($q) => $q->whereIn('skill_type', $groups->keys()))
                    ->exists();
                abort_if($alreadyApproved, 409, 'This active examination already has an approved rubric for one or more of these competencies.');
            }
            if ($groups->isEmpty()) {
                return response()->json(['message' => 'Add criteria before approving this rubric.'], 422);
            }

            foreach ($groups as $skill => $criteria) {
                if (!$enabledSkills->contains($skill)) {
                    return response()->json(['message' => "{$skill} is not an enabled skill on this exam."], 422);
                }
                if (abs($criteria->sum('weight') - 100) > 0.01) {
                    return response()->json(['message' => "Criteria weights for {$skill} must total 100%."], 422);
                }
                foreach ($criteria as $criterion) {
                    if (trim((string) $criterion->criteria) === '' || $criterion->weight <= 0 || $criterion->max_points <= 0) {
                        return response()->json(['message' => "Complete each {$skill} criterion before approval."], 422);
                    }
                    if (array_key_exists('expected_status', $criterion->rule_config ?? [])) {
                        return response()->json(['message' => 'Assessment scores must come from verified evidence or Proctor review.'], 422);
                    }
                    if ($skill === 'web_development' && $criterion->eval_type === 'deterministic'
                        && !in_array($criterion->rule_config['check'] ?? null, [
                            'frontend_structure', 'styling_and_layout', 'client_interactivity',
                            'backend_processing', 'database_integration',
                        ], true)) {
                        return response()->json(['message' => 'Every deterministic Web Development criterion needs a supported check rule.'], 422);
                    }
                    if ($skill === 'web_development' && isset($criterion->rule_config['runtime_tests'])) {
                        $check = $criterion->rule_config['check'] ?? null;
                        if (!in_array($check, ['backend_processing', 'database_integration'], true)) {
                            return response()->json(['message' => 'PHP request tests belong only to backend or database criteria.'], 422);
                        }
                        $tests = $criterion->rule_config['runtime_tests'];
                        $error = is_array($tests)
                            ? WebProjectRuntimeService::validateTests($tests)
                            : 'PHP request tests must be a list.';
                        if ($error !== null) {
                            return response()->json(['message' => $error], 422);
                        }
                    }
                }
            }

            $oldValues = $rubric->only(['status', 'approved_by', 'approved_at', 'version']);

            $rubric->update([
                'status'      => 'approved',
                'approved_by' => $user->id,
                'approved_at' => now(),
            ]);

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'rubric_approved',
                'resource_type' => 'Rubric',
                'resource_id'   => $rubric->id,
                'old_values'    => $oldValues,
                'new_values'    => $rubric->fresh()->only(['status', 'approved_by', 'approved_at', 'version']),
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return response()->json($rubric->load('criteria.testCases'));
        });
    }
}
