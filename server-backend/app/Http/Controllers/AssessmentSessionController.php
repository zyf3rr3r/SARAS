<?php

namespace App\Http\Controllers;

use App\Models\ActiveAssessmentSession;
use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\RevalidaCycle;
use App\Models\RoomAssignment;
use App\Models\User;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AssessmentSessionController extends Controller
{
    /**
     * Start or resume an active assessment session for a student.
     * Enforces the rule: Exactly ONE active session per student account at a time.
     */
    public function start(Request $request)
    {
        $user = auth('api')->user();
        abort_unless($user && $user->role === 'student', 403, 'Only students can take assessment sessions.');

        $examId = $request->input('exam_id');
        if ($examId) {
            $exam = Exam::findOrFail($examId);
            ProctorAccess::requireExam($user, $exam);
        } else {
            $exam = ProctorAccess::examsFor($user)->where('status', 'active')->first();
        }
        abort_unless($exam?->status === 'active', 422, 'Select an active assigned examination.');

        return DB::transaction(function () use ($user, $request, $exam) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            return $this->startForExam($request, $user, $exam);
        });
    }

    private function startForExam(Request $request, User $user, Exam $exam)
    {
        $cycleId = $exam?->revalida_cycle_id ?? RevalidaCycle::activeCycle()?->id;

        $tokenFromClient = $request->header('X-Assessment-Session-Token')
            ?? $request->input('session_token');

        // Look for existing ACTIVE session for this student
        $existingSession = ActiveAssessmentSession::where('student_id', $user->id)
            ->where('status', 'ACTIVE')
            ->whereNull('ended_at')
            ->latest('started_at')
            ->first();

        if ($existingSession) {
            // Case C: Student refreshes or reconnects using the SAME authorized session token
            if ((int) $existingSession->exam_id === (int) $exam->id && $existingSession->matchesToken($tokenFromClient)) {
                $existingSession->update([
                    'last_activity_at' => now(),
                    'ip_address'       => $request->ip(),
                ]);

                return response()->json([
                    'message'          => 'Assessment session active.',
                    'session'          => $existingSession->makeVisible('session_token'),
                    'is_new_session'   => false,
                ]);
            }

            // Case A/B: Different browser or second device attempting concurrent access
            // Rule 5.3: Keep the original session alive. BLOCK the second attempt!
            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'session_blocked_concurrent_attempt',
                'resource_type' => 'ActiveAssessmentSession',
                'resource_id'   => $existingSession->id,
                'remark'        => 'Blocked second access attempt from IP ' . $request->ip() . ' while session ' . $existingSession->id . ' is active.',
            ]);

            return response()->json([
                'error'              => 'Active Revalida Session Detected',
                'message'            => 'This student account already has an active assessment session. Only one active Revalida session is allowed at a time. Please contact your Proctor if you need to transfer to another device or recover your session.',
                'active_session_id'  => $existingSession->id,
                'started_at'         => $existingSession->started_at,
                'is_blocked'         => true,
            ], 409); // 409 Conflict
        }

        // No active session found: create a new ACTIVE assessment session
        $newToken = (string) Str::uuid();
        $newSession = ActiveAssessmentSession::create([
            'student_id'        => $user->id,
            'revalida_cycle_id' => $cycleId,
            'exam_id'           => $exam?->id,
            'session_token'     => $newToken,
            'started_at'        => now(),
            'last_activity_at'  => now(),
            'status'            => 'ACTIVE',
            'ip_address'        => $request->ip(),
            'device_info'       => $request->header('User-Agent'),
        ]);

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => 'session_started',
            'resource_type' => 'ActiveAssessmentSession',
            'resource_id'   => $newSession->id,
            'remark'        => 'Active assessment session initialized on IP ' . $request->ip(),
        ]);

        return response()->json([
            'message'        => 'Active assessment session created.',
            'session'        => $newSession->makeVisible('session_token'),
            'is_new_session' => true,
        ], 201);
    }

    /**
     * Heartbeat check: ensures the current session remains active and valid.
     */
    public function heartbeat(Request $request)
    {
        $user = auth('api')->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $token = $request->header('X-Assessment-Session-Token')
            ?? $request->input('session_token');

        if (!$token) {
            return response()->json(['message' => 'No assessment session token provided.'], 400);
        }

        $session = ActiveAssessmentSession::where('session_token', $token)
            ->where('student_id', $user->id)
            ->first();

        if (!$session) {
            return response()->json([
                'valid'   => false,
                'status'  => 'NOT_FOUND',
                'message' => 'Assessment session was not found.',
            ], 404);
        }

        if ($session->status !== 'ACTIVE') {
            return response()->json([
                'valid'              => false,
                'status'             => $session->status,
                'termination_reason' => $session->termination_reason,
                'message'            => match ($session->status) {
                    'RESET_BY_PROCTOR' => 'Your assessment session was reset by your Proctor. You may now start a new session on your authorized workstation.',
                    'RESET_BY_ADMIN'   => 'Your assessment session was reset by an Administrator.',
                    'TERMINATED'       => 'Your assessment session was terminated.',
                    'COMPLETED'        => 'Your assessment session is already completed.',
                    default            => 'Your assessment session is no longer active.',
                },
            ], 403);
        }

        $session->update([
            'last_activity_at' => now(),
        ]);

        return response()->json([
            'valid'   => true,
            'status'  => 'ACTIVE',
            'session' => $session,
        ]);
    }

    /**
     * List active sessions for monitoring.
     * Proctors see their assigned candidate sessions.
     * Admins see all active sessions.
     */
    public function activeSessions(Request $request)
    {
        $user = auth('api')->user();
        abort_unless(ProctorAccess::isProctor($user) || ProctorAccess::isAdministrator($user), 403, 'Unauthorized.');

        $query = ActiveAssessmentSession::with(['student', 'exam', 'revalidaCycle', 'terminatedBy'])
            ->latest('started_at');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        } else {
            $query->where('status', 'ACTIVE');
        }

        if ($request->filled('school_year_id')) {
            $query->where('revalida_cycle_id', $request->school_year_id);
        }

        if (ProctorAccess::isProctor($user)) {
            $supervisedStudentUserIds = RoomAssignment::where('proctor_user_id', $user->id)
                ->whereNotNull('student_user_id')
                ->whereNotNull('room_id')
                ->pluck('student_user_id')
                ->toArray();

            $query->whereIn('student_id', $supervisedStudentUserIds);
        }

        return response()->json($query->get());
    }

    /**
     * Proctor or Admin reset of an active session.
     * Does NOT delete student progress or files!
     */
    public function reset(Request $request, $id)
    {
        $user = auth('api')->user();
        abort_unless(ProctorAccess::isProctor($user) || ProctorAccess::isAdministrator($user), 403, 'Unauthorized.');

        $session = ActiveAssessmentSession::with('student')->findOrFail($id);

        if (ProctorAccess::isProctor($user)) {
            $isSupervised = RoomAssignment::where('proctor_user_id', $user->id)
                ->where('student_user_id', $session->student_id)
                ->whereNotNull('room_id')
                ->exists();
            abort_unless($isSupervised, 403, 'You are not authorized to reset this student session.');
        }

        $reason = $request->input('reason', 'Workstation transfer / hardware recovery');
        $resetStatus = ProctorAccess::isAdministrator($user) ? 'RESET_BY_ADMIN' : 'RESET_BY_PROCTOR';

        $session->update([
            'status'                => $resetStatus,
            'ended_at'              => now(),
            'terminated_by_user_id' => $user->id,
            'termination_reason'    => $reason,
        ]);

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => strtolower($resetStatus),
            'resource_type' => 'ActiveAssessmentSession',
            'resource_id'   => $session->id,
            'exam_id'       => $session->exam_id,
            'remark'        => "Session reset for student {$session->student?->name} (ID: {$session->student_id}). Reason: {$reason}",
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json([
            'message' => 'Active session successfully reset. Student can now resume from an authorized workstation without data loss.',
            'session' => $session,
        ]);
    }

    /**
     * Terminate an active assessment session by Proctor or Admin.
     */
    public function terminate(Request $request, $id)
    {
        $user = auth('api')->user();
        abort_unless(ProctorAccess::isProctor($user) || ProctorAccess::isAdministrator($user), 403, 'Unauthorized.');

        $session = ActiveAssessmentSession::with('student')->findOrFail($id);

        if (ProctorAccess::isProctor($user)) {
            $isSupervised = RoomAssignment::where('proctor_user_id', $user->id)
                ->where('student_user_id', $session->student_id)
                ->whereNotNull('room_id')
                ->exists();
            abort_unless($isSupervised, 403, 'You are not authorized to terminate this student session.');
        }

        $reason = $request->input('reason', 'Terminated by ' . ProctorAccess::canonicalRole($user));

        $session->update([
            'status'                => 'TERMINATED',
            'ended_at'              => now(),
            'terminated_by_user_id' => $user->id,
            'termination_reason'    => $reason,
        ]);

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => 'session_terminated',
            'resource_type' => 'ActiveAssessmentSession',
            'resource_id'   => $session->id,
            'exam_id'       => $session->exam_id,
            'remark'        => "Session terminated for student {$session->student?->name} (ID: {$session->student_id}). Reason: {$reason}",
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json([
            'message' => 'Assessment session terminated.',
            'session' => $session,
        ]);
    }

    /**
     * Mark an active session as COMPLETED upon final submission.
     * Requires the matching active session token to prevent cross-device hijack.
     */
    public function complete(Request $request)
    {
        $user = auth('api')->user();
        abort_unless($user && ProctorAccess::isStudent($user), 403, 'Unauthorized.');

        return DB::transaction(fn () => $this->completeActiveSession($request, $user));
    }

    private function completeActiveSession(Request $request, User $user)
    {
        $token = $request->header('X-Assessment-Session-Token')
            ?? $request->input('session_token');

        $session = ActiveAssessmentSession::where('student_id', $user->id)
            ->where('status', 'ACTIVE')
            ->whereNull('ended_at')
            ->latest('started_at')
            ->lockForUpdate()
            ->first();

        if (!$session) {
            abort_if(config('saras.require_assessment_session', true), 403, 'A valid active assessment session is required.');
            return response()->json(['message' => 'No active assessment session to complete.']);
        }

        if (
            !$session->matchesToken($token)
            || ($request->filled('exam_id') && (int) $session->exam_id !== (int) $request->input('exam_id'))
        ) {
            return response()->json([
                'error'   => 'Invalid Assessment Session Token',
                'message' => 'A valid active assessment session token is required to complete this session.',
            ], 403);
        }

        $session->update([
            'status'   => 'COMPLETED',
            'ended_at' => now(),
        ]);

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => 'session_completed',
            'resource_type' => 'ActiveAssessmentSession',
            'resource_id'   => $session->id,
            'exam_id'       => $session->exam_id,
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json(['message' => 'Assessment session completed.']);
    }
}
