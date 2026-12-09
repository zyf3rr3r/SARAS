<?php

namespace App\Support;

use App\Models\ActiveAssessmentSession;
use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\FinalScore;
use App\Models\RoomAssignment;
use App\Models\Rubric;
use App\Models\Submission;
use App\Models\User;
use App\Models\UserAccessScope;
use Illuminate\Database\Eloquent\Builder;

class ProctorAccess
{
    public const OVERSIGHT_CAPABILITIES = [
        'can_edit_rubrics',
        'can_approve_rubrics',
        'can_modify_scores',
        'can_validate_scores',
        'can_release_results',
        'can_manage_exams',
        'can_manage_rosters',
        'can_manage_proctors',
        'can_manage_technical_config',
    ];

    public static function canonicalRole(?User $user): string
    {
        if (!$user) {
            return 'guest';
        }

        return match ((string) $user->role) {
            'student'              => 'student',
            'proctor', 'faculty'   => 'proctor',
            'admin', 'edp'         => 'edp',
            'dean', 'program_chair'=> 'dean',
            default                => (string) $user->role,
        };
    }

    public static function isStudent(?User $user): bool
    {
        return $user !== null && $user->role === 'student';
    }

    public static function isAdministrator(?User $user): bool
    {
        return $user !== null && in_array($user->role, ['admin', 'edp'], true);
    }

    public static function isOversightRole(?User $user): bool
    {
        return $user !== null && in_array($user->role, ['dean', 'program_chair'], true);
    }

    public static function isProctor(?User $user): bool
    {
        return $user !== null && in_array($user->role, ['proctor', 'faculty'], true);
    }

    public static function isStaff(?User $user): bool
    {
        return self::isAdministrator($user) || self::isProctor($user) || self::isOversightRole($user);
    }

    /**
     * Centralized institutional activation switch (disabled by default).
     * Individual UserAccessScope capability flags cannot bypass this gate.
     */
    public static function isExpandedOversightAuthorityEnabled(): bool
    {
        return (bool) config('saras.enable_expanded_oversight_authority', false);
    }

    public static function canAwardGrades(?User $user): bool
    {
        return self::isProctor($user);
    }

    /**
     * Check whether a single UserAccessScope row strictly matches the target Exam
     * using conjunctive (AND) boundary checks to prevent cross-unit OR escalation.
     */
    private static function scopeRowMatchesExam(UserAccessScope $scope, Exam $exam): bool
    {
        $hasBoundary = $scope->department_id !== null
            || $scope->program_id !== null
            || $scope->course_id !== null
            || $scope->revalida_cycle_id !== null;

        if (!$hasBoundary) {
            return false;
        }

        if ($scope->department_id !== null && (int) $exam->department_id !== (int) $scope->department_id) {
            return false;
        }
        if ($scope->program_id !== null && (int) $exam->program_id !== (int) $scope->program_id) {
            return false;
        }
        if ($scope->course_id !== null && (int) $exam->course_id !== (int) $scope->course_id) {
            return false;
        }
        if ($scope->revalida_cycle_id !== null && (int) $exam->revalida_cycle_id !== (int) $scope->revalida_cycle_id) {
            return false;
        }

        return true;
    }

    /**
     * Check whether a Dean/Program Chair has an explicitly authorized granular capability
     * for the given Exam. Requires BOTH institutional activation AND a matching scope flag.
     */
    public static function hasOversightCapability(?User $user, Exam $exam, string $capability): bool
    {
        if (!self::isOversightRole($user)) {
            return false;
        }

        if (!self::isExpandedOversightAuthorityEnabled()) {
            return false;
        }

        if (!in_array($capability, self::OVERSIGHT_CAPABILITIES, true)) {
            return false;
        }

        $scopes = UserAccessScope::query()->where('user_id', $user->id)->get();
        foreach ($scopes as $scope) {
            if ((bool) $scope->{$capability} && self::scopeRowMatchesExam($scope, $exam)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Check whether a Dean/Program Chair holds a capability on at least one bounded scope
     * while institutional activation is enabled.
     */
    public static function hasAnyOversightCapability(?User $user, string $capability): bool
    {
        if (!self::isOversightRole($user) || !self::isExpandedOversightAuthorityEnabled()) {
            return false;
        }

        if (!in_array($capability, self::OVERSIGHT_CAPABILITIES, true)) {
            return false;
        }

        return UserAccessScope::query()
            ->where('user_id', $user->id)
            ->where($capability, true)
            ->where(function (Builder $q) {
                $q->whereNotNull('department_id')
                    ->orWhereNotNull('program_id')
                    ->orWhereNotNull('course_id')
                    ->orWhereNotNull('revalida_cycle_id');
            })
            ->exists();
    }

    /**
     * Compute effective server-side capabilities exposed to the authenticated user profile.
     * Raw role names must never be trusted alone on the client for privileged actions.
     */
    public static function effectiveCapabilities(User $user): array
    {
        $isAdmin = self::isAdministrator($user);
        $isProctor = self::isProctor($user);
        $isOversight = self::isOversightRole($user);
        $expandedEnabled = self::isExpandedOversightAuthorityEnabled();

        return [
            'canonical_role'                       => self::canonicalRole($user),
            'expanded_oversight_authority_enabled' => $expandedEnabled,
            'can_manage_users'                     => $isAdmin,
            'can_manage_exams'                     => $isAdmin || self::hasAnyOversightCapability($user, 'can_manage_exams'),
            'can_manage_rosters'                   => $isAdmin || self::hasAnyOversightCapability($user, 'can_manage_rosters'),
            'can_manage_proctors'                  => $isAdmin || self::hasAnyOversightCapability($user, 'can_manage_proctors'),
            'can_manage_technical_config'          => $isAdmin || self::hasAnyOversightCapability($user, 'can_manage_technical_config'),
            'can_edit_rubrics'                     => $isProctor || self::hasAnyOversightCapability($user, 'can_edit_rubrics'),
            'can_approve_rubrics'                  => $isProctor || self::hasAnyOversightCapability($user, 'can_approve_rubrics'),
            'can_review_assessments'               => $isProctor || $isOversight || $isAdmin,
            'can_modify_scores'                    => $isProctor || self::hasAnyOversightCapability($user, 'can_modify_scores'),
            'can_validate_scores'                  => $isProctor || self::hasAnyOversightCapability($user, 'can_validate_scores'),
            'can_release_results'                  => $isProctor || self::hasAnyOversightCapability($user, 'can_release_results'),
            'can_run_pipeline'                     => $isProctor || $isAdmin || self::hasAnyOversightCapability($user, 'can_manage_technical_config'),
            'can_view_analytics'                   => $isProctor || $isOversight || $isAdmin,
            'can_view_audit_logs'                  => $isAdmin || $isOversight,
            'can_monitor_sessions'                 => $isProctor || $isAdmin,
        ];
    }

    /**
     * Check whether a Proctor Evaluator is assigned to the given Exam for rubric workflows.
     * Draft exams allow roomless pre-assignments so Proctors can approve rubrics before seating;
     * non-draft exams strictly require a finalized room assignment (room_id IS NOT NULL).
     */
    public static function isProctorAssignedToExam(?User $user, Exam $exam): bool
    {
        if (!self::isProctor($user)) {
            return false;
        }

        $query = RoomAssignment::query()
            ->where('proctor_user_id', $user->id)
            ->where('exam_id', $exam->id);

        if ($exam->status !== 'draft') {
            $query->whereNotNull('room_id');
        }

        return $query->exists();
    }

    /**
     * Exam query scoped for rubric viewing (separates draft-rubric review from active exam visibility).
     */
    public static function rubricExamsFor(User $user): Builder
    {
        if (self::isStudent($user)) {
            return Exam::query()->whereRaw('1 = 0');
        }

        if (self::isProctor($user)) {
            return Exam::query()->where(function (Builder $outer) use ($user) {
                $outer->whereHas('roomAssignments', fn (Builder $assignments) =>
                    $assignments->where('proctor_user_id', $user->id)->whereNotNull('room_id')
                )->orWhere(function (Builder $draftQuery) use ($user) {
                    $draftQuery->where('status', 'draft')
                        ->whereHas('roomAssignments', fn (Builder $assignments) =>
                            $assignments->where('proctor_user_id', $user->id));
                });
            });
        }

        return self::examsFor($user);
    }

    public static function canViewRubric(?User $user, Exam $exam): bool
    {
        if (!$user || self::isStudent($user)) {
            return false;
        }

        if (self::isAdministrator($user)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            return self::canAccessExamByOversight($user, $exam);
        }

        if (self::isProctor($user)) {
            return self::isProctorAssignedToExam($user, $exam);
        }

        return false;
    }

    public static function canEditRubrics(?User $user, Exam $exam): bool
    {
        if (self::isProctorAssignedToExam($user, $exam)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            return self::hasOversightCapability($user, $exam, 'can_edit_rubrics');
        }

        return false;
    }

    public static function canApproveRubrics(?User $user, Exam $exam): bool
    {
        if (self::isProctorAssignedToExam($user, $exam)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            return self::hasOversightCapability($user, $exam, 'can_approve_rubrics');
        }

        return false;
    }

    /**
     * Academic scoring/modification check for a specific submission.
     * EDP System Administrators are strictly prohibited from modifying or validating scores.
     */
    public static function canModifySubmissionScores(?User $user, Submission $submission): bool
    {
        if (!$user || self::isAdministrator($user) || self::isStudent($user)) {
            return false;
        }

        if (!self::canAccessSubmission($user, $submission)) {
            return false;
        }

        if (self::isProctor($user)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            $exam = $submission->relationLoaded('exam') ? $submission->exam : Exam::find($submission->exam_id);
            return $exam !== null && self::hasOversightCapability($user, $exam, 'can_modify_scores');
        }

        return false;
    }

    /**
     * Academic validation/confirmation check for a specific submission.
     */
    public static function canValidateSubmissionScores(?User $user, Submission $submission): bool
    {
        if (!$user || self::isAdministrator($user) || self::isStudent($user)) {
            return false;
        }

        if (!self::canAccessSubmission($user, $submission)) {
            return false;
        }

        if (self::isProctor($user)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            $exam = $submission->relationLoaded('exam') ? $submission->exam : Exam::find($submission->exam_id);
            return $exam !== null && self::hasOversightCapability($user, $exam, 'can_validate_scores');
        }

        return false;
    }

    /**
     * Official result release check for a specific student + exam.
     * EDP System Administrators are strictly prohibited from releasing results.
     */
    public static function canReleaseResultsForExam(?User $user, User $student, Exam $exam): bool
    {
        if (!$user || self::isAdministrator($user) || self::isStudent($user)) {
            return false;
        }

        if (self::isProctor($user)) {
            return RoomAssignment::query()
                ->where('proctor_user_id', $user->id)
                ->where('student_user_id', $student->id)
                ->where('exam_id', $exam->id)
                ->whereNotNull('room_id')
                ->exists();
        }

        if (self::isOversightRole($user)) {
            return self::hasOversightCapability($user, $exam, 'can_release_results');
        }

        return false;
    }

    /**
     * Verify whether a user account held valid academic validator/releaser role for an Exam.
     * Used by OfficialResultService to accept both Proctors and institutionally authorized Oversight roles.
     */
    public static function isAuthorizedAcademicAuthority(?User $actor, Exam $exam, string $capability): bool
    {
        if (!$actor) {
            return false;
        }

        if (self::isProctor($actor)) {
            return true;
        }

        if (self::isOversightRole($actor)) {
            return self::hasOversightCapability($actor, $exam, $capability);
        }

        return false;
    }

    public static function canRunPipelineForSubmission(?User $user, Submission $submission): bool
    {
        if (!$user || self::isStudent($user)) {
            return false;
        }

        if (!self::canAccessSubmission($user, $submission)) {
            return false;
        }

        if (self::isAdministrator($user) || self::isProctor($user)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            $exam = $submission->relationLoaded('exam') ? $submission->exam : Exam::find($submission->exam_id);
            return $exam !== null && self::hasOversightCapability($user, $exam, 'can_manage_technical_config');
        }

        return false;
    }

    public static function canAccessExamByOversight(?User $user, Exam $exam): bool
    {
        if (!self::isOversightRole($user)) {
            return false;
        }

        $scopes = UserAccessScope::query()->where('user_id', $user->id)->get();
        if ($scopes->isNotEmpty()) {
            foreach ($scopes as $scope) {
                if (self::scopeRowMatchesExam($scope, $exam)) {
                    return true;
                }
            }
            return false;
        }

        // Fallback to user's direct department/program assignment when no explicit UserAccessScope rows exist
        if ($user->program_id !== null) {
            if ((int) $exam->program_id !== (int) $user->program_id) {
                return false;
            }
            if ($user->department_id !== null && (int) $exam->department_id !== (int) $user->department_id) {
                return false;
            }
            return true;
        }

        if ($user->department_id !== null) {
            return (int) $exam->department_id === (int) $user->department_id;
        }

        return false;
    }

    public static function canAccessAssignment(?User $user, RoomAssignment $assignment): bool
    {
        if (!$user) {
            return false;
        }

        if (self::isAdministrator($user)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            $exam = $assignment->relationLoaded('exam') ? $assignment->exam : ($assignment->exam_id ? Exam::find($assignment->exam_id) : null);
            return $exam !== null && self::canAccessExamByOversight($user, $exam);
        }

        if (self::isProctor($user)) {
            return $assignment->exam_id !== null
                && $assignment->room_id !== null
                && (int) $assignment->proctor_user_id === (int) $user->id;
        }

        return self::isStudent($user) && (int) $assignment->student_user_id === (int) $user->id;
    }

    public static function canAccessStudentRecord(?User $user, int $studentUserId): bool
    {
        if (!$user) {
            return false;
        }

        if (self::isAdministrator($user)) {
            return true;
        }

        if (self::isStudent($user)) {
            return (int) $user->id === $studentUserId;
        }

        if (self::isProctor($user)) {
            return RoomAssignment::query()
                ->where('proctor_user_id', $user->id)
                ->where('student_user_id', $studentUserId)
                ->whereNotNull('room_id')
                ->exists();
        }

        if (self::isOversightRole($user)) {
            $examIds = self::examsFor($user)->pluck('exams.id');
            if ($examIds->isNotEmpty()) {
                $inScopedExam = RoomAssignment::query()
                    ->where('student_user_id', $studentUserId)
                    ->whereIn('exam_id', $examIds)
                    ->exists()
                    || Submission::query()
                        ->where('student_id', $studentUserId)
                        ->whereIn('exam_id', $examIds)
                        ->exists();
                if ($inScopedExam) {
                    return true;
                }
            }

            $student = User::select(['id', 'department_id', 'program_id'])->find($studentUserId);
            if (!$student) {
                return false;
            }

            $scopes = UserAccessScope::query()->where('user_id', $user->id)->get();
            if ($scopes->isNotEmpty()) {
                foreach ($scopes as $scope) {
                    if ($scope->department_id === null && $scope->program_id === null) {
                        continue;
                    }
                    if ($scope->department_id !== null && (int) $student->department_id !== (int) $scope->department_id) {
                        continue;
                    }
                    if ($scope->program_id !== null && (int) $student->program_id !== (int) $scope->program_id) {
                        continue;
                    }
                    return true;
                }
                return false;
            }

            if ($user->program_id !== null) {
                return (int) $student->program_id === (int) $user->program_id
                    && ($user->department_id === null || (int) $student->department_id === (int) $user->department_id);
            }

            return $user->department_id !== null && (int) $student->department_id === (int) $user->department_id;
        }

        return false;
    }

    public static function canAccessSubmission(?User $user, Submission $submission): bool
    {
        if (!$user) {
            return false;
        }

        if (self::isAdministrator($user)) {
            return true;
        }

        if (self::isStudent($user)) {
            return (int) $submission->student_id === (int) $user->id;
        }

        if (self::isOversightRole($user)) {
            $exam = $submission->relationLoaded('exam') ? $submission->exam : Exam::find($submission->exam_id);
            return $exam !== null && self::canAccessExamByOversight($user, $exam);
        }

        return self::isProctor($user)
            && RoomAssignment::query()
                ->where('proctor_user_id', $user->id)
                ->where('student_user_id', $submission->student_id)
                ->where('exam_id', $submission->exam_id)
                ->whereNotNull('room_id')
                ->exists();
    }

    public static function submissionsFor(User $user): Builder
    {
        $query = Submission::query();

        if (self::isAdministrator($user)) {
            return $query;
        }

        if (self::isStudent($user)) {
            return $query->where('student_id', $user->id);
        }

        if (self::isOversightRole($user)) {
            $examIds = self::examsFor($user)->select('exams.id');
            return $query->whereIn('exam_id', $examIds);
        }

        if (self::isProctor($user)) {
            return $query->whereHas('roomAssignments', fn (Builder $assignments) =>
                $assignments->where('proctor_user_id', $user->id)->whereNotNull('room_id'));
        }

        return $query->whereRaw('1 = 0');
    }

    public static function examsFor(User $user): Builder
    {
        $query = Exam::query();

        if (self::isAdministrator($user)) {
            return $query;
        }

        if (self::isOversightRole($user)) {
            $scopes = UserAccessScope::query()->where('user_id', $user->id)->get();
            if ($scopes->isNotEmpty()) {
                return $query->where(function (Builder $outer) use ($scopes) {
                    $matchedAny = false;
                    foreach ($scopes as $scope) {
                        $hasBoundary = $scope->department_id !== null
                            || $scope->program_id !== null
                            || $scope->course_id !== null
                            || $scope->revalida_cycle_id !== null;
                        if (!$hasBoundary) {
                            continue;
                        }
                        $matchedAny = true;
                        $outer->orWhere(function (Builder $rowQuery) use ($scope) {
                            if ($scope->department_id !== null) {
                                $rowQuery->where('department_id', (int) $scope->department_id);
                            }
                            if ($scope->program_id !== null) {
                                $rowQuery->where('program_id', (int) $scope->program_id);
                            }
                            if ($scope->course_id !== null) {
                                $rowQuery->where('course_id', (int) $scope->course_id);
                            }
                            if ($scope->revalida_cycle_id !== null) {
                                $rowQuery->where('revalida_cycle_id', (int) $scope->revalida_cycle_id);
                            }
                        });
                    }
                    if (!$matchedAny) {
                        $outer->whereRaw('1 = 0');
                    }
                });
            }

            if ($user->program_id !== null) {
                $query->where('program_id', (int) $user->program_id);
                if ($user->department_id !== null) {
                    $query->where('department_id', (int) $user->department_id);
                }
                return $query;
            }

            if ($user->department_id !== null) {
                return $query->where('department_id', (int) $user->department_id);
            }

            return $query->whereRaw('1 = 0');
        }

        if (self::isProctor($user)) {
            return $query->whereHas('roomAssignments', fn (Builder $assignments) =>
                $assignments->where('proctor_user_id', $user->id)->whereNotNull('room_id'));
        }

        if (self::isStudent($user)) {
            return $query->whereHas('roomAssignments', fn (Builder $assignments) =>
                $assignments->where('student_user_id', $user->id)->whereNotNull('room_id'));
        }

        return $query->whereRaw('1 = 0');
    }

    public static function auditLogsFor(User $user): Builder
    {
        if (self::isAdministrator($user)) {
            return AuditLog::query();
        }

        if (self::isOversightRole($user)) {
            $examIds = self::examsFor($user)->pluck('exams.id');
            $scopes = UserAccessScope::query()->where('user_id', $user->id)->get();

            $rubricIds = $examIds->isEmpty() ? collect() : Rubric::query()->whereIn('exam_id', $examIds)->pluck('id');
            $submissionIds = $examIds->isEmpty() ? collect() : Submission::query()->whereIn('exam_id', $examIds)->pluck('id');
            $assignmentIds = $examIds->isEmpty() ? collect() : RoomAssignment::query()->whereIn('exam_id', $examIds)->pluck('id');
            $sessionIds = $examIds->isEmpty() ? collect() : ActiveAssessmentSession::query()->whereIn('exam_id', $examIds)->pluck('id');
            $finalScoreIds = $submissionIds->isEmpty()
                ? collect()
                : FinalScore::query()->whereIn('submission_id', $submissionIds)->pluck('id');

            return AuditLog::query()->where(function (Builder $q) use (
                $user,
                $scopes,
                $examIds,
                $rubricIds,
                $submissionIds,
                $assignmentIds,
                $sessionIds,
                $finalScoreIds
            ) {
                $matchedClause = false;

                if ($examIds->isNotEmpty()) {
                    $matchedClause = true;
                    $q->whereIn('exam_id', $examIds)
                      ->orWhere(fn (Builder $e) => $e->where('resource_type', 'Exam')->whereIn('resource_id', $examIds));
                }

                // Preserve visibility of audit logs whose underlying Exam/Submission was deleted
                // by matching persisted department_id / program_id scope columns strictly for non-User academic resources.
                if ($scopes->isNotEmpty()) {
                    foreach ($scopes as $scope) {
                        if ($scope->department_id === null && $scope->program_id === null) {
                            continue;
                        }
                        $matchedClause = true;
                        $q->orWhere(function (Builder $scopeQ) use ($scope) {
                            $scopeQ->where('resource_type', '!=', 'User');
                            if ($scope->department_id !== null) {
                                $scopeQ->where('department_id', (int) $scope->department_id);
                            }
                            if ($scope->program_id !== null) {
                                $scopeQ->where('program_id', (int) $scope->program_id);
                            }
                        });
                    }
                } elseif ($user->program_id !== null || $user->department_id !== null) {
                    $matchedClause = true;
                    $q->orWhere(function (Builder $scopeQ) use ($user) {
                        $scopeQ->where('resource_type', '!=', 'User');
                        if ($user->department_id !== null) {
                            $scopeQ->where('department_id', (int) $user->department_id);
                        }
                        if ($user->program_id !== null) {
                            $scopeQ->where('program_id', (int) $user->program_id);
                        }
                    });
                }

                if ($rubricIds->isNotEmpty()) {
                    $matchedClause = true;
                    $q->orWhere(fn (Builder $r) => $r->where('resource_type', 'Rubric')->whereIn('resource_id', $rubricIds));
                }
                if ($submissionIds->isNotEmpty()) {
                    $matchedClause = true;
                    $q->orWhere(fn (Builder $s) => $s->where('resource_type', 'Submission')->whereIn('resource_id', $submissionIds));
                }
                if ($assignmentIds->isNotEmpty()) {
                    $matchedClause = true;
                    $q->orWhere(fn (Builder $a) => $a->where('resource_type', 'RoomAssignment')->whereIn('resource_id', $assignmentIds));
                }
                if ($sessionIds->isNotEmpty()) {
                    $matchedClause = true;
                    $q->orWhere(fn (Builder $as) => $as->where('resource_type', 'ActiveAssessmentSession')->whereIn('resource_id', $sessionIds));
                }
                if ($finalScoreIds->isNotEmpty()) {
                    $matchedClause = true;
                    $q->orWhere(fn (Builder $f) => $f->where('resource_type', 'FinalScore')->whereIn('resource_id', $finalScoreIds));
                }

                if (!$matchedClause) {
                    $q->whereRaw('1 = 0');
                }
            });
        }

        return AuditLog::query()->whereRaw('1 = 0');
    }

    public static function requireSubmission(User $user, Submission $submission): void
    {
        abort_unless(self::canAccessSubmission($user, $submission), 403, 'You do not have access to this submission.');
    }

    public static function requireExam(User $user, Exam $exam): void
    {
        abort_unless(self::examsFor($user)->whereKey($exam->id)->exists(), 403, 'You do not have access to this exam.');
    }
}
