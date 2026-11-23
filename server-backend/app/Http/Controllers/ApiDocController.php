<?php

namespace App\Http\Controllers;

/**
 * @OA\Info(
 *     title="SARAS API",
 *     version="1.0.0",
 *     description="Skill-Based Automated Revalida Assessment System — REST API Documentation",
 *     @OA\Contact(email="admin@smccnasipit.edu.ph"),
 *     @OA\License(name="MIT")
 * )
 *
 * @OA\Server(url="/api", description="Local development server")
 *
 * @OA\SecurityScheme(
 *     securityScheme="bearerAuth",
 *     type="http",
 *     scheme="bearer",
 *     bearerFormat="JWT"
 * )
 *
 * @OA\Tag(name="Auth", description="Authentication endpoints")
 * @OA\Tag(name="Exams", description="Exam management")
 * @OA\Tag(name="Submissions", description="Student file submissions")
 * @OA\Tag(name="Grading", description="Automated grading pipeline")
 * @OA\Tag(name="Faculty", description="Faculty review and dashboard")
 * @OA\Tag(name="Analytics", description="Reporting and analytics")
 * @OA\Tag(name="Admin", description="Administrative operations")
 *
 * @OA\Post(
 *     path="/auth/login",
 *     tags={"Auth"},
 *     summary="Login and get JWT token",
 *     description="Students sign in with their linked student number. Proctors and administrators sign in with institutional email. Student email is reserved for password recovery and is not accepted for login.",
 *     @OA\RequestBody(required=true,
 *         @OA\JsonContent(required={"identifier","password"},
 *             @OA\Property(property="identifier", type="string", example="2022-01438"),
 *             @OA\Property(property="password", type="string", example="student123")
 *         )
 *     ),
 *     @OA\Response(response=200, description="Login successful",
 *         @OA\JsonContent(
 *             @OA\Property(property="access_token", type="string"),
 *             @OA\Property(property="token_type", type="string", example="bearer"),
 *             @OA\Property(property="expires_in", type="integer"),
 *             @OA\Property(property="user", type="object")
 *         )
 *     ),
 *     @OA\Response(response=401, description="Invalid credentials")
 * )
 *
 * @OA\Post(
 *     path="/auth/register/lookup",
 *     tags={"Auth"},
 *     summary="Step 1 of student registration — look up room assignment by Student ID",
 *     @OA\RequestBody(required=true,
 *         @OA\JsonContent(required={"student_id"},
 *             @OA\Property(property="student_id", type="string", example="2023-00123")
 *         )
 *     ),
 *     @OA\Response(response=200, description="Student found",
 *         @OA\JsonContent(
 *             @OA\Property(property="student_id", type="string"),
 *             @OA\Property(property="student_name", type="string"),
 *             @OA\Property(property="section", type="string"),
 *             @OA\Property(property="room", type="string"),
 *             @OA\Property(property="time_slot", type="string"),
 *             @OA\Property(property="instructor", type="string")
 *         )
 *     ),
 *     @OA\Response(response=404, description="Student ID not found")
 * )
 *
 * @OA\Post(
 *     path="/auth/register",
 *     tags={"Auth"},
 *     summary="Step 2 of student registration — create account",
 *     @OA\RequestBody(required=true,
 *         @OA\JsonContent(required={"name","email","password","password_confirmation","role"},
 *             @OA\Property(property="name", type="string"),
 *             @OA\Property(property="email", type="string"),
 *             @OA\Property(property="password", type="string"),
 *             @OA\Property(property="password_confirmation", type="string"),
 *             @OA\Property(property="role", type="string", example="student")
 *         )
 *     ),
 *     @OA\Response(response=201, description="Account created")
 * )
 *
 * @OA\Get(
 *     path="/exams",
 *     tags={"Exams"},
 *     summary="List all exams",
 *     security={{"bearerAuth":{}}},
 *     @OA\Response(response=200, description="List of exams")
 * )
 *
 * @OA\Post(
 *     path="/exams",
 *     tags={"Exams"},
 *     summary="Create a new exam (Admin only)",
 *     security={{"bearerAuth":{}}},
 *     @OA\RequestBody(required=true,
 *         @OA\JsonContent(required={"name"},
 *             @OA\Property(property="name", type="string", example="CCIS Revalida 2026"),
 *             @OA\Property(property="date", type="string", format="date"),
 *             @OA\Property(property="time_limit", type="integer", example=180),
 *             @OA\Property(property="instructions", type="string")
 *         )
 *     ),
 *     @OA\Response(response=201, description="Exam created")
 * )
 *
 * @OA\Post(
 *     path="/exams/{id}/activate",
 *     tags={"Exams"},
 *     summary="Activate an exam",
 *     security={{"bearerAuth":{}}},
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer")),
 *     @OA\Response(response=200, description="Exam activated")
 * )
 *
 * @OA\Post(
 *     path="/submissions",
 *     tags={"Submissions"},
 *     summary="Submit a file for assessment",
 *     security={{"bearerAuth":{}}},
 *     @OA\RequestBody(required=true,
 *         @OA\MediaType(mediaType="multipart/form-data",
 *             @OA\Schema(required={"exam_id","skill_area"},
 *                 @OA\Property(property="exam_id", type="integer"),
 *                 @OA\Property(property="skill_area", type="string", enum={"word","spreadsheet","programming","database","web_development"}),
 *                 @OA\Property(property="file", type="string", format="binary"),
 *                 @OA\Property(property="files", type="array", @OA\Items(type="string", format="binary"))
 *             )
 *         )
 *     ),
 *     @OA\Response(response=201, description="Submission created")
 * )
 *
 * @OA\Post(
 *     path="/submissions/{id}/grade",
 *     tags={"Grading"},
 *     summary="Start the full grading pipeline (deterministic checks + AI assessment)",
 *     security={{"bearerAuth":{}}},
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer")),
 *     @OA\Response(response=200, description="Grading started")
 * )
 *
 * @OA\Get(
 *     path="/submissions/{id}/grading-status",
 *     tags={"Grading"},
 *     summary="Get the current grading status and results for a submission",
 *     security={{"bearerAuth":{}}},
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer")),
 *     @OA\Response(response=200, description="Grading status",
 *         @OA\JsonContent(
 *             @OA\Property(property="status", type="string"),
 *             @OA\Property(property="checks", type="array", @OA\Items(type="object")),
 *             @OA\Property(property="ai", type="object"),
 *             @OA\Property(property="final_score", type="object")
 *         )
 *     )
 * )
 *
 * @OA\Post(
 *     path="/submissions/{id}/confirm-score",
 *     tags={"Grading"},
 *     summary="Faculty confirms or overrides the AI score",
 *     security={{"bearerAuth":{}}},
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer")),
 *     @OA\RequestBody(required=false,
 *         @OA\JsonContent(
 *             @OA\Property(property="faculty_score", type="number", example=88),
 *             @OA\Property(property="feedback", type="string")
 *         )
 *     ),
 *     @OA\Response(response=200, description="Score confirmed")
 * )
 *
 * @OA\Get(
 *     path="/faculty/review-queue",
 *     tags={"Faculty"},
 *     summary="Get all submissions pending faculty review",
 *     security={{"bearerAuth":{}}},
 *     @OA\Response(response=200, description="Review queue")
 * )
 *
 * @OA\Get(
 *     path="/analytics/overview",
 *     tags={"Analytics"},
 *     summary="Get overall exam analytics and KPIs",
 *     security={{"bearerAuth":{}}},
 *     @OA\Response(response=200, description="Analytics overview")
 * )
 *
 * @OA\Get(
 *     path="/admin/audit-log",
 *     tags={"Admin"},
 *     summary="Get the system audit log (Admin only)",
 *     security={{"bearerAuth":{}}},
 *     @OA\Response(response=200, description="Audit log entries")
 * )
 */
class ApiDocController extends Controller
{
    // This controller exists solely to host OpenAPI annotations.
    // Actual API endpoints are in their respective controllers.
}
