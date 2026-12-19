<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\RoomAssignmentController;
use App\Http\Controllers\RoomController;
use App\Http\Controllers\ExamController;
use App\Http\Controllers\SubmissionController;
use App\Http\Controllers\RubricController;
use App\Http\Controllers\GradingController;
use App\Http\Controllers\FacultyController;
use App\Http\Controllers\ProctorController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\RevalidaCycleController;
use App\Http\Controllers\AssessmentSessionController;
use App\Http\Controllers\ResultPdfController;

/*
|--------------------------------------------------------------------------
| SARAS API Routes — Skill-Based Automated Revalida Assessment System
|--------------------------------------------------------------------------
*/

// Authentication
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:15,1');
    Route::post('register/lookup', [AuthController::class, 'lookupStudent'])->middleware('throttle:20,1');
    Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:10,1');
    Route::post('reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');
    Route::post('login',    [AuthController::class, 'login'])->middleware('throttle:20,1');

    Route::middleware(['auth:api', 'single.session'])->group(function () {
        Route::post('logout',  [AuthController::class, 'logout']);
        Route::post('refresh', [AuthController::class, 'refresh']);
        Route::get('me',       [AuthController::class, 'me']);
    });
});

// System Health Check (Public Lightweight Probe)
Route::get('health', function () {
    return response()->json([
        'status'    => 'ok',
        'service'   => 'SARAS API',
        'timestamp' => now()->toIso8601String(),
    ]);
});

// ─── Protected Routes ──────────────────────────────────────────────────────
Route::middleware(['auth:api', 'single.session'])->group(function () {

    // ── Revalida School Year / Cycles ────────────────────────────────────
    Route::get('revalida-cycles',                      [RevalidaCycleController::class, 'index']);
    Route::get('revalida-cycles/my-cycles',            [RevalidaCycleController::class, 'myCycles']);
    Route::get('revalida-cycles/student/check-access', [RevalidaCycleController::class, 'checkAccess']);

    Route::middleware('role:admin')->group(function () {
        Route::post('revalida-cycles',                 [RevalidaCycleController::class, 'store']);
        Route::put('revalida-cycles/{id}',             [RevalidaCycleController::class, 'update']);
        Route::delete('revalida-cycles/{id}',          [RevalidaCycleController::class, 'destroy']);
    });

    // ── Active Assessment Sessions (Single Active Session Enforcement) ───
    Route::post('assessment-sessions/start',           [AssessmentSessionController::class, 'start']);
    Route::match(['get', 'post'], 'assessment-sessions/heartbeat', [AssessmentSessionController::class, 'heartbeat']);
    Route::post('assessment-sessions/complete',        [AssessmentSessionController::class, 'complete']);

    Route::middleware('role:proctor,admin')->group(function () {
        Route::get('assessment-sessions/active',       [AssessmentSessionController::class, 'activeSessions']);
        Route::post('assessment-sessions/{id}/reset',  [AssessmentSessionController::class, 'reset']);
        Route::post('assessment-sessions/{id}/terminate', [AssessmentSessionController::class, 'terminate']);
    });

    // ── Official Individual Revalida Results & PDF ────────────────────────
    Route::get('results/student/{studentId}/summary',  [ResultPdfController::class, 'getSummary']);
    Route::get('results/student/{studentId}/pdf',      [ResultPdfController::class, 'downloadPdf']);

    Route::middleware('role:proctor,admin,dean,program_chair')->group(function () {
        Route::post('proctor/students/{studentId}/release', [ResultPdfController::class, 'releaseResults']);
    });

    // Academic Structure (Departments, Programs, Courses)
    Route::get('academic-structure',                    [ExamController::class, 'academicStructure']);
    Route::middleware('role:admin')->post('academic-structure', [ExamController::class, 'storeAcademicStructure']);

    // System Pre-Flight Engine Readiness (Proctor, Admin, EDP, Oversight)
    Route::middleware('role:proctor,admin,edp,dean,program_chair')->get('system/health', function () {
        $dbOk = false;
        try {
            \Illuminate\Support\Facades\DB::connection()->getPdo();
            $dbOk = true;
        } catch (\Throwable) {
            $dbOk = false;
        }

        $zipOk = class_exists(\ZipArchive::class);
        $aiEnabled = app()->environment('testing') && config('saras.allow_synthetic_ai_inference') === true;
        $sandboxesEnabled = app()->environment('testing') && config('saras.allow_synthetic_sandbox_execution') === true;
        $ollamaAvailable = false;
        try {
            $ollamaAvailable = $aiEnabled && app(\App\Services\OllamaService::class)->isAvailable();
        } catch (\Throwable) {
            $ollamaAvailable = false;
        }

        $progAvailable = false;
        try {
            $progAvailable = $sandboxesEnabled && app(\App\Services\ProgrammingSandboxService::class)->isAvailable();
        } catch (\Throwable) {
            $progAvailable = false;
        }

        $dbSandboxAvailable = false;
        try {
            $dbSandboxAvailable = $sandboxesEnabled && app(\App\Services\DatabaseSandboxService::class)->isAvailable();
        } catch (\Throwable) {
            $dbSandboxAvailable = false;
        }

        $webRunnerConfigured = $sandboxesEnabled && trim((string) config('services.web_runner.url')) !== ''
            && trim((string) config('services.web_runner.token')) !== '';

        return response()->json([
            'status'    => ($dbOk && $zipOk) ? 'ready' : 'degraded',
            'timestamp' => now()->toIso8601String(),
            'engines'   => [
                'database'            => $dbOk ? 'online' : 'offline',
                'docx_xlsx_parser'    => $zipOk ? 'online' : 'offline',
                'ollama_ai'           => !$aiEnabled ? 'disabled' : ($ollamaAvailable ? 'online' : 'offline'),
                'programming_sandbox' => !$sandboxesEnabled ? 'disabled' : ($progAvailable ? 'online' : 'offline'),
                'database_sandbox'    => !$sandboxesEnabled ? 'disabled' : ($dbSandboxAvailable ? 'online' : 'offline'),
                'web_runner'          => $webRunnerConfigured ? 'configured' : 'proctor_review',
                'queue_connection'    => (string) config('queue.default', 'sync'),
            ],
            'features'  => [
                'web_development'              => (bool) config('saras.enable_web_dev', false),
                'attendance'                   => (bool) config('saras.enable_attendance', false),
                'expanded_oversight_authority' => (bool) config('saras.enable_expanded_oversight_authority', false),
            ],
        ]);
    });

    // ── Exams (Proctor, Oversight + Admin) ───────────────────────────────
    Route::get('exams',                                 [ExamController::class, 'index']);
    Route::get('exams/{id}',                            [ExamController::class, 'show']);
    Route::get('exams/{id}/skills',                     [ExamController::class, 'skills']);
    Route::get('exams/{id}/skills/{skill}/starter-file', [ExamController::class, 'getStarterFile']);

    Route::middleware('role:admin')->group(function () {
        Route::post('exams',               [ExamController::class, 'store']);
        Route::put('exams/{id}',           [ExamController::class, 'update']);
        Route::delete('exams/{id}',        [ExamController::class, 'destroy']);
        Route::post('exams/{id}/activate', [ExamController::class, 'activate']);
        Route::post('exams/{id}/close',    [ExamController::class, 'close']);
    });

    // ── Submissions (Students) ───────────────────────────────────────────
    Route::get('submissions',                           [SubmissionController::class, 'index']);
    Route::post('submissions',                          [SubmissionController::class, 'store']);
    Route::get('submissions/{id}',                      [SubmissionController::class, 'show']);
    Route::put('submissions/{id}',                      [SubmissionController::class, 'update']);
    Route::delete('submissions/{id}',                   [SubmissionController::class, 'destroy']);
    Route::get('submissions/{id}/files',                [SubmissionController::class, 'files']);
    Route::get('submissions/{id}/files/{fileId}',       [SubmissionController::class, 'downloadFile']);
    Route::get('submissions/{id}/files/{fileId}/inspect', [SubmissionController::class, 'inspectFile']);
    Route::get('submissions/{id}/export-pdf',           [SubmissionController::class, 'exportPdf']);

    // ── Grading Pipeline ─────────────────────────────────────────────────
    Route::get('submissions/{id}/checks',               [GradingController::class, 'getChecks']);
    Route::get('submissions/{id}/ai-assessment',        [GradingController::class, 'getAiAssessment']);
    Route::get('submissions/{id}/ai-attempts',          [GradingController::class, 'getAiAttempts']);
    Route::get('submissions/{id}/grading-status',       [GradingController::class, 'gradingStatus']);

    Route::middleware('role:proctor,admin,dean,program_chair')->group(function () {
        Route::post('submissions/{id}/run-checks',      [GradingController::class, 'runChecks']);
        Route::post('submissions/{id}/run-ai-assessment', [GradingController::class, 'runAiAssessment']);
        Route::post('submissions/{id}/grade',           [GradingController::class, 'startGrading']);
        Route::post('submissions/{id}/confirm-score',   [GradingController::class, 'confirmScore']);
    });

    // Rubrics (Evaluator & Oversight roles only; Student Examinees are strictly blocked from hidden rubric rules and answer keys)
    Route::middleware('role:proctor,admin,dean,program_chair')->group(function () {
        Route::get('rubrics',                [RubricController::class, 'index']);
        Route::get('rubrics/templates',      [RubricController::class, 'templates']);
        Route::get('rubrics/{id}',           [RubricController::class, 'show']);
    });

    Route::middleware('role:proctor,dean,program_chair')->group(function () {
        Route::post('rubrics',                    [RubricController::class, 'store']);
        Route::put('rubrics/{id}',                [RubricController::class, 'update']);
        Route::delete('rubrics/{id}',             [RubricController::class, 'destroy']);
        Route::post('rubrics/from-template',      [RubricController::class, 'fromTemplate']);
        Route::post('rubrics/{id}/criteria/bulk', [RubricController::class, 'bulkCriteria']);
        Route::post('rubrics/{id}/approve',       [RubricController::class, 'approve']);
    });

    // ── Proctor & Faculty Dashboard (Dual mapped) ────────────────────────
    Route::middleware('role:proctor,admin,dean,program_chair')->group(function () {
        foreach (['proctor', 'faculty'] as $prefix) {
            Route::get("{$prefix}/review-queue",            [ProctorController::class, 'reviewQueue']);
            Route::get("{$prefix}/dashboard",               [ProctorController::class, 'dashboard']);
            Route::get("{$prefix}/score-adjustments",        [ProctorController::class, 'allScoreAdjustments']);
            Route::get("{$prefix}/submissions/{id}/review", [ProctorController::class, 'getReview']);
            Route::get("{$prefix}/submissions/{id}/score-history", [ProctorController::class, 'scoreHistory']);
            Route::post("{$prefix}/submissions/{id}/review", [ProctorController::class, 'submitReview']);
            Route::put("{$prefix}/submissions/{id}/review",  [ProctorController::class, 'updateReview']);
        }
    });

    // ── Analytics & Program Oversight ────────────────────────────────────
    Route::middleware('role:proctor,admin,dean,program_chair')->group(function () {
        Route::get('analytics/trends',                      [AnalyticsController::class, 'approvedTrends']);
        Route::get('analytics/exam/{id}/overview',          [AnalyticsController::class, 'examOverview']);
        Route::get('analytics/exam/{id}/ranking',           [AnalyticsController::class, 'examRanking']);
        Route::get('analytics/exam/{id}/by-skill',          [AnalyticsController::class, 'bySkill']);
        Route::get('analytics/exam/{id}/by-section',        [AnalyticsController::class, 'bySection']);
        Route::get('analytics/student/{id}/history',        [AnalyticsController::class, 'studentHistory']);
        Route::get('analytics/exam/{id}/export-roster-pdf', [AnalyticsController::class, 'exportRosterPdf']);
        Route::get('analytics/export',                      [AnalyticsController::class, 'export']);
    });

    // Room Assignment Student Lookup (Accessible to examinees & supervisors)
    Route::get('admin/room-assignments/lookup/{studentId}', [RoomAssignmentController::class, 'lookup']);

    // ── Admin Panel ───────────────────────────────────────────────────────
    Route::middleware('role:admin')->group(function () {
        // Room Assignments
        Route::get('admin/proctors',                         [RoomAssignmentController::class, 'proctors']);
        Route::get('admin/proctor-rosters',                  [RoomAssignmentController::class, 'proctorRosters']);
        Route::post('admin/proctor-rosters/bulk-assign',     [RoomAssignmentController::class, 'bulkAssignProctor']);
        Route::get('admin/room-assignments/template-csv',    [RoomAssignmentController::class, 'downloadTemplateCsv']);
        Route::post('admin/room-assignments/upload',         [RoomAssignmentController::class, 'upload']);
        Route::get('admin/room-assignments',                 [RoomAssignmentController::class, 'index']);
        Route::get('admin/room-assignments/{id}',            [RoomAssignmentController::class, 'show']);
        Route::post('admin/room-assignments/{id}/check-in',  [RoomAssignmentController::class, 'checkIn']);
        Route::put('admin/room-assignments/{id}',            [RoomAssignmentController::class, 'update']);
        Route::delete('admin/room-assignments/{id}',         [RoomAssignmentController::class, 'destroy']);

        // Rooms
        Route::get('admin/rooms',                                [RoomController::class, 'index']);
        Route::post('admin/rooms',                               [RoomController::class, 'store']);
        Route::get('admin/rooms/{id}/export-door-signage-pdf',   [RoomAssignmentController::class, 'exportDoorSignagePdf']);
        Route::put('admin/rooms/{id}',                           [RoomController::class, 'update']);
        Route::delete('admin/rooms/{id}',                        [RoomController::class, 'destroy']);

        // User Management
        Route::get('admin/users/template-csv', [AdminController::class, 'downloadTemplateCsv']);
        Route::post('admin/users/bulk-import', [AdminController::class, 'bulkImportUsers']);
        Route::get('admin/users',              [AdminController::class, 'users']);
        Route::post('admin/users',             [AdminController::class, 'createUser']);
        Route::put('admin/users/{id}',         [AdminController::class, 'updateUser']);
        Route::delete('admin/users/{id}',      [AdminController::class, 'deleteUser']);
    });

    // ── Scoped Read-Only Audit Logs (EDP System Admin + Scoped Dean / Program Chair) ──
    Route::middleware('role:admin,dean,program_chair')->group(function () {
        Route::get('admin/audit-logs',      [AdminController::class, 'auditLogs']);
        Route::get('admin/audit-logs/{id}', [AdminController::class, 'auditLog']);
    });

    // ── Proctor Supervised Roster ─────────────────────────────────────────
    Route::middleware('role:proctor,admin')->group(function () {
        Route::get('proctor/roster',                         [RoomAssignmentController::class, 'proctorRoster']);
        Route::post('proctor/room-assignments/{id}/check-in', [RoomAssignmentController::class, 'proctorCheckIn']);
    });
});
