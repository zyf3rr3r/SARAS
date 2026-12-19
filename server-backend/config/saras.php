<?php

return [
    /*
    |--------------------------------------------------------------------------
    | SARAS Official Competency & Scope Feature Flags
    |--------------------------------------------------------------------------
    | Provisional defaults aligned with the November 23, 2026 SARAS manuscript:
    | - Four official competencies: word, spreadsheet, database, programming
    | - Web Development disabled for new assessments (historical records preserved)
    | - Attendance check-in mutations disabled (room/seat/proctor rosters preserved)
    */
    'enable_web_dev' => false,
    'enable_attendance' => false,
    'require_assessment_session' => true,
    'allow_synthetic_ai_inference' => false,
    'allow_live_synthetic_ai_http' => false,
    'allow_synthetic_sandbox_execution' => false,
    'allow_live_synthetic_sandbox_http' => false,
    'parser_python' => env('SARAS_PARSER_PYTHON'),
    /*
    |--------------------------------------------------------------------------
    | Institutional Activation Lock — Expanded Dean / Program Chair Authority
    |--------------------------------------------------------------------------
    | Disabled by default. Individual granular capability flags on
    | user_access_scopes (can_edit_rubrics, can_approve_rubrics,
    | can_modify_scores, can_validate_scores, can_release_results, and
    | operational flags) CANNOT bypass this institutional activation gate.
    */
    'enable_expanded_oversight_authority' => filter_var(env('SARAS_ENABLE_EXPANDED_OVERSIGHT_AUTHORITY', false), FILTER_VALIDATE_BOOLEAN),
    'official_competencies' => array_keys(\App\Support\AssessmentScope::FORMATS),
];
