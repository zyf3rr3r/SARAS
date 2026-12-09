<?php

namespace App\Support;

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
    public static function isAdministrator(User $user): bool
    {
        return in_array($user->role, ['admin', 'edp'], true);
    }

    public static function isOversightRole(User $user): bool
    {
        return in_array($user->role, ['dean', 'program_chair'], true);
    }

    public static function isProctor(User $user): bool
    {
        return in_array($user->role, ['proctor', 'faculty'], true);
    }

    public static function canAwardGrades(User $user): bool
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
     * for the given Exam. Disabled by default unless a matching UserAccessScope sets it true.
     */
    public static function hasOversightCapability(User $user, Exam $exam, string $capability): bool
    {
        if (!self::isOversightRole($user)) {
            return false;
        }

        $allowedCapabilities = [
            'can_edit_rubrics',
            'can_approve_rubrics',
            'can_modify_scores',
            'can_validate_scores',
            'can_release_results',
        ];
        if (!in_array($capability, $allowedCapabilities, true)) {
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
     * Check whether a Proctor Evaluator is assigned to the given Exam for rubric workflows.
     * Draft exams allow roomless pre-assignments so Proctors can approve rubrics before seating;
     * non-draft exams strictly require a finalized room assignment (room_id IS NOT NULL).
     */
    public static function isProctorAssignedToExam(User $user, Exam $exam): bool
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

    public static function canViewRubric(User $user, Exam $exam): bool
    {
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

    /**
     * Provisional default academic rubric editing policy:
     * - Assigned Proctor Evaluators may edit rubrics for their assigned exams.
     * - Deans/Program Chairs require explicit granular `can_edit_rubrics` authorization in scope.
     * - EDP Administrators may edit draft rubric technical configurations only if not approving academic criteria.
     */
    public static function canEditRubrics(User $user, Exam $exam): bool
    {
        if (self::isProctorAssignedToExam($user, $exam)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            return self::hasOversightCapability($user, $exam, 'can_edit_rubrics');
        }

        return false;
    }

    /**
     * Provisional default academic rubric approval policy:
     * - Assigned Proctor Evaluators are the provisional default approvers for their assigned exams.
     * - Deans/Program Chairs require explicit granular `can_approve_rubrics` authorization in scope (disabled by default).
     * - EDP System Administrators must NOT independently approve academic rubrics.
     */
    public static function canApproveRubrics(User $user, Exam $exam): bool
    {
        if (self::isProctorAssignedToExam($user, $exam)) {
            return true;
        }

        if (self::isOversightRole($user)) {
            return self::hasOversightCapability($user, $exam, 'can_approve_rubrics');
        }

        return false;
    }

    public static function canAccessExamByOversight(User $user, Exam $exam): bool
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

    public static function canAccessAssignment(User $user, RoomAssignment $assignment): bool
    {
        if (self::isAdministrator($user)) {
            return true;
        }

        if (self::isOversightRole($user) && $assignment->exam) {
            return self::canAccessExamByOversight($user, $assignment->exam);
        }

        if (self::isProctor($user)) {
            return $assignment->exam_id !== null
                && $assignment->room_id !== null
                && (int) $assignment->proctor_user_id === (int) $user->id;
        }

        return $user->role === 'student' && (int) $assignment->student_user_id === (int) $user->id;
    }

    public static function canAccessSubmission(User $user, Submission $submission): bool
    {
        if (self::isAdministrator($user)) {
            return true;
        }

        if ($user->role === 'student') {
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

        if ($user->role === 'student') {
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

        if ($user->role === 'student') {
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
            if ($examIds->isEmpty()) {
                return AuditLog::query()->whereRaw('1 = 0');
            }

            $rubricIds = Rubric::query()->whereIn('exam_id', $examIds)->pluck('id');
            $submissionIds = Submission::query()->whereIn('exam_id', $examIds)->pluck('id');
            $assignmentIds = RoomAssignment::query()->whereIn('exam_id', $examIds)->pluck('id');
            $finalScoreIds = $submissionIds->isEmpty()
                ? collect()
                : FinalScore::query()->whereIn('submission_id', $submissionIds)->pluck('id');

            return AuditLog::query()->where(function (Builder $q) use (
                $examIds,
                $rubricIds,
                $submissionIds,
                $assignmentIds,
                $finalScoreIds
            ) {
                $q->where(fn (Builder $e) => $e->where('resource_type', 'Exam')->whereIn('resource_id', $examIds));

                if ($rubricIds->isNotEmpty()) {
                    $q->orWhere(fn (Builder $r) => $r->where('resource_type', 'Rubric')->whereIn('resource_id', $rubricIds));
                }
                if ($submissionIds->isNotEmpty()) {
                    $q->orWhere(fn (Builder $s) => $s->where('resource_type', 'Submission')->whereIn('resource_id', $submissionIds));
                }
                if ($assignmentIds->isNotEmpty()) {
                    $q->orWhere(fn (Builder $a) => $a->where('resource_type', 'RoomAssignment')->whereIn('resource_id', $assignmentIds));
                }
                if ($finalScoreIds->isNotEmpty()) {
                    $q->orWhere(fn (Builder $f) => $f->where('resource_type', 'FinalScore')->whereIn('resource_id', $finalScoreIds));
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
