<?php

namespace App\Http\Controllers;

use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\TestCase;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RubricController extends Controller
{
    public function index()
    {
        $query = Rubric::with(['criteria.testCases', 'exam']);
        if (auth('api')->user()?->role !== 'admin') {
            $query->whereIn('exam_id', ProctorAccess::examsFor(auth('api')->user())->select('id'));
        }
        return response()->json($query->latest()->get());
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'exam_id'  => 'required|exists:exams,id',
            'name'     => 'nullable|string',
            'criteria' => 'nullable|array',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);
        ProctorAccess::requireExam(auth('api')->user(), \App\Models\Exam::findOrFail($request->exam_id));

        $rubric = Rubric::create([
            'exam_id'    => $request->exam_id,
            'name'       => $request->name ?? 'Standard Assessment Rubric',
            'created_by' => auth('api')->id() ?? 1,
            'version'    => 1,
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

        return response()->json($rubric->load('criteria.testCases'), 201);
    }

    public function show($id)
    {
        $rubric = Rubric::with(['criteria.testCases', 'exam'])->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $rubric->exam);
        return response()->json($rubric);
    }

    public function update(Request $request, $id)
    {
        $rubric = Rubric::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $rubric->exam);
        $rubric->update($request->only(['name']));
        return response()->json($rubric->load('criteria.testCases'));
    }

    public function destroy($id)
    {
        $rubric = Rubric::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $rubric->exam);
        $rubric->delete();
        return response()->json(['message' => 'Rubric deleted']);
    }

    public function templates()
    {
        return response()->json([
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
        ]);
    }

    public function bulkCriteria(Request $request, $id)
    {
        $rubric = Rubric::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $rubric->exam);
        $criteria = $request->input('criteria', []);

        // Delete existing criteria and their test cases
        $rubric->criteria()->delete();

        foreach ($criteria as $criterionData) {
            $testCases = $criterionData['test_cases'] ?? ($criterionData['testCases'] ?? []);
            unset($criterionData['test_cases'], $criterionData['testCases'], $criterionData['id']);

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

        return response()->json($rubric->load('criteria.testCases'));
    }
}
