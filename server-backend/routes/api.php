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
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\AdminController;

/*
|--------------------------------------------------------------------------
| SARAS API Routes
|--------------------------------------------------------------------------
*/

// ─── Authentication ────────────────────────────────────────────────────────
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('register/lookup', [AuthController::class, 'lookupStudent']);
    Route::post('forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('reset-password', [AuthController::class, 'resetPassword']);
    Route::post('login',    [AuthController::class, 'login']);

    Route::middleware('auth:api')->group(function () {
        Route::post('logout',  [AuthController::class, 'logout']);
        Route::post('refresh', [AuthController::class, 'refresh']);
        Route::get('me',       [AuthController::class, 'me']);
    });
});

// ─── Protected Routes ──────────────────────────────────────────────────────
Route::middleware('auth:api')->group(function () {

    // ── Exams (faculty + admin) ──────────────────────────────────────────
    Route::get('exams',                                 [ExamController::class, 'index']);
    Route::get('exams/{id}',                            [ExamController::class, 'show']);
    Route::get('exams/{id}/skills',                     [ExamController::class, 'skills']);
    Route::get('exams/{id}/skills/{skill}/starter-file', [ExamController::class, 'getStarterFile']);

    Route::middleware('role:faculty,admin')->group(function () {
        Route::post('exams',               [ExamController::class, 'store']);
        Route::put('exams/{id}',           [ExamController::class, 'update']);
        Route::delete('exams/{id}',        [ExamController::class, 'destroy']);
        Route::post('exams/{id}/activate', [ExamController::class, 'activate']);
        Route::post('exams/{id}/close',    [ExamController::class, 'close']);
    });

    // ── Submissions (students) ───────────────────────────────────────────
    Route::get('submissions',                           [SubmissionController::class, 'index']);
    Route::post('submissions',                          [SubmissionController::class, 'store']);
    Route::get('submissions/{id}',                      [SubmissionController::class, 'show']);
    Route::put('submissions/{id}',                      [SubmissionController::class, 'update']);
    Route::delete('submissions/{id}',                   [SubmissionController::class, 'destroy']);
    Route::get('submissions/{id}/files',                [SubmissionController::class, 'files']);
    Route::get('submissions/{id}/files/{fileId}',       [SubmissionController::class, 'downloadFile']);
    Route::get('submissions/{id}/export-pdf',           [SubmissionController::class, 'exportPdf']);

    // ── Grading Pipeline ─────────────────────────────────────────────────
    Route::post('submissions/{id}/run-checks',          [GradingController::class, 'runChecks']);
    Route::get('submissions/{id}/checks',               [GradingController::class, 'getChecks']);
    Route::post('submissions/{id}/run-ai-assessment',   [GradingController::class, 'runAiAssessment']);
    Route::get('submissions/{id}/ai-assessment',        [GradingController::class, 'getAiAssessment']);
    Route::post('submissions/{id}/grade',               [GradingController::class, 'startGrading']);
    Route::get('submissions/{id}/grading-status',       [GradingController::class, 'gradingStatus']);

    Route::middleware('role:faculty,admin')->group(function () {
        Route::post('submissions/{id}/confirm-score', [GradingController::class, 'confirmScore']);
    });

    // ── Rubrics (faculty) ────────────────────────────────────────────────
    Route::get('rubrics',                [RubricController::class, 'index']);
    Route::get('rubrics/templates',      [RubricController::class, 'templates']);
    Route::get('rubrics/{id}',           [RubricController::class, 'show']);

    Route::middleware('role:faculty,admin')->group(function () {
        Route::post('rubrics',               [RubricController::class, 'store']);
        Route::put('rubrics/{id}',           [RubricController::class, 'update']);
        Route::delete('rubrics/{id}',        [RubricController::class, 'destroy']);
        Route::post('rubrics/from-template', [RubricController::class, 'fromTemplate']);
        Route::post('rubrics/{id}/criteria/bulk', [RubricController::class, 'bulkCriteria']);
    });

    // ── Faculty Dashboard ────────────────────────────────────────────────
    Route::middleware('role:faculty,admin')->group(function () {
        Route::get('faculty/review-queue',              [FacultyController::class, 'reviewQueue']);
        Route::get('faculty/dashboard',                 [FacultyController::class, 'dashboard']);
        Route::get('faculty/submissions/{id}/review',   [FacultyController::class, 'getReview']);
        Route::post('faculty/submissions/{id}/review',  [FacultyController::class, 'submitReview']);
        Route::put('faculty/submissions/{id}/review',   [FacultyController::class, 'updateReview']);
    });

    // ── Analytics ────────────────────────────────────────────────────────
    Route::middleware('role:faculty,admin')->group(function () {
        Route::get('analytics/exam/{id}/overview',    [AnalyticsController::class, 'examOverview']);
        Route::get('analytics/exam/{id}/by-skill',    [AnalyticsController::class, 'bySkill']);
        Route::get('analytics/exam/{id}/by-section',  [AnalyticsController::class, 'bySection']);
        Route::get('analytics/student/{id}/history',        [AnalyticsController::class, 'studentHistory']);
        Route::get('analytics/exam/{id}/export-roster-pdf', [AnalyticsController::class, 'exportRosterPdf']);
        Route::get('analytics/export',                      [AnalyticsController::class, 'export']);
    });

    // ── Admin Panel ───────────────────────────────────────────────────────
    Route::middleware('role:admin')->group(function () {
        // Room Assignments
        Route::post('admin/room-assignments/upload',         [RoomAssignmentController::class, 'upload']);
        Route::get('admin/room-assignments',                 [RoomAssignmentController::class, 'index']);
        Route::get('admin/room-assignments/{id}',            [RoomAssignmentController::class, 'show']);
        Route::get('admin/room-assignments/lookup/{studentId}', [RoomAssignmentController::class, 'lookup']);
        Route::post('admin/room-assignments/{id}/check-in',  [RoomAssignmentController::class, 'checkIn']);
        Route::put('admin/room-assignments/{id}',            [RoomAssignmentController::class, 'update']);
        Route::delete('admin/room-assignments/{id}',         [RoomAssignmentController::class, 'destroy']);

        // Rooms
        Route::get('admin/rooms',                                [RoomController::class, 'index']);
        Route::post('admin/rooms',                               [RoomController::class, 'store']);
        Route::get('admin/rooms/{id}/export-door-signage-pdf',   [RoomAssignmentController::class, 'exportDoorSignagePdf']);
        Route::put('admin/rooms/{id}',                           [RoomController::class, 'update']);
        Route::delete('admin/rooms/{id}',                        [RoomController::class, 'destroy']);

        // Audit Logs
        Route::get('admin/audit-logs',      [AdminController::class, 'auditLogs']);
        Route::get('admin/audit-logs/{id}', [AdminController::class, 'auditLog']);

        // User Management
        Route::get('admin/users',           [AdminController::class, 'users']);
        Route::post('admin/users',          [AdminController::class, 'createUser']);
        Route::put('admin/users/{id}',      [AdminController::class, 'updateUser']);
        Route::delete('admin/users/{id}',   [AdminController::class, 'deleteUser']);
    });
});
