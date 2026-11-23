<?php

namespace App\Services;

use App\Models\Exam;
use App\Models\Rubric;
use App\Models\RubricCriterion;

class ExamRubricDraftService
{
    public function createForExam(Exam $exam, int $creatorId): Rubric
    {
        $rubric = Rubric::create([
            'exam_id' => $exam->id,
            'created_by' => $creatorId,
            'version' => 1,
            'name' => 'Assessment rubric draft',
            'status' => 'draft',
        ]);

        foreach ($exam->skills()->where('enabled', true)->pluck('skill_type') as $skillType) {
            if ($skillType === 'web_development') {
                foreach ([
                    ['Frontend HTML5 Semantic Markup & Forms', 'frontend_structure', 20],
                    ['Visual Styling & Responsive CSS Design', 'styling_and_layout', 20],
                    ['Client-Side Interactivity & JavaScript Logic', 'client_interactivity', 15],
                    ['Backend PHP Architecture & Request Handling', 'backend_processing', 25],
                    ['Relational Database Schema & CRUD Integration', 'database_integration', 20],
                ] as $index => [$name, $check, $points]) {
                    RubricCriterion::create([
                        'rubric_id' => $rubric->id,
                        'skill_type' => $skillType,
                        'eval_type' => 'deterministic',
                        'criteria' => $name,
                        'rule_config' => ['check' => $check],
                        'max_points' => $points,
                        'weight' => $points,
                        'sort_order' => $index + 1,
                    ]);
                }
            }

            if ($skillType === 'spreadsheet') {
                foreach ([
                    ['Required Lookup & Statistical Formulas', 'deterministic', 40, ['required_formulas' => ['SUM', 'AVERAGE', 'IF', 'VLOOKUP'], 'min_rows' => 8]],
                    ['Data Visualization & Chart Integration', 'deterministic', 20, ['require_chart' => true]],
                    ['Model Organization & Formatting', 'ai_assisted', 40, null],
                ] as $index => [$name, $evalType, $points, $rule]) {
                    RubricCriterion::create([
                        'rubric_id' => $rubric->id,
                        'skill_type' => $skillType,
                        'eval_type' => $evalType,
                        'criteria' => $name,
                        'rule_config' => $rule,
                        'max_points' => $points,
                        'weight' => $points,
                        'sort_order' => $index + 1,
                    ]);
                }
            }
        }

        return $rubric;
    }
}
