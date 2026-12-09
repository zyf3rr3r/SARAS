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
    'enable_web_dev' => filter_var(env('SARAS_ENABLE_WEB_DEV', false), FILTER_VALIDATE_BOOLEAN),
    'enable_attendance' => filter_var(env('SARAS_ENABLE_ATTENDANCE', false), FILTER_VALIDATE_BOOLEAN),
    'official_competencies' => ['word', 'spreadsheet', 'database', 'programming'],
];
