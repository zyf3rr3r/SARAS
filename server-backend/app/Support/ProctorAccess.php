<?php

namespace App\Support;

use App\Models\Exam;
use App\Models\RoomAssignment;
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

    public static function oversightScopeIds(User $user): array
    {
        $scopes = UserAccessScope::query()->where('user_id', $user->id)->get();

        $departmentIds = $scopes->pluck('department_id')
            ->when($user->department_id, fn ($c) => $c->push($user->department_id))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $programIds = $scopes->pluck('program_id')
            ->when($user->program_id, fn ($c) => $c->push($user->program_id))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $courseIds = $scopes->pluck('course_id')
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        return [
            'department_ids' => $departmentIds,
            'program_ids'    => $programIds,
            'course_ids'     => $courseIds,
        ];
    }

    public static function canAccessExamByOversight(User $user, Exam $exam): bool
    {
        if (!self::isOversightRole($user)) {
            return false;
        }

        $scope = self::oversightScopeIds($user);
        if (empty($scope['department_ids']) && empty($scope['program_ids']) && empty($scope['course_ids'])) {
            return false;
        }

        if (!empty($scope['course_ids']) && $exam->course_id && in_array((int) $exam->course_id, $scope['course_ids'], true)) {
            return true;
        }

        if (!empty($scope['program_ids']) && $exam->program_id && in_array((int) $exam->program_id, $scope['program_ids'], true)) {
            return true;
        }

        if (!empty($scope['department_ids']) && $exam->department_id && in_array((int) $exam->department_id, $scope['department_ids'], true)) {
            return true;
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
            $scope = self::oversightScopeIds($user);
            if (empty($scope['department_ids']) && empty($scope['program_ids']) && empty($scope['course_ids'])) {
                return $query->whereRaw('1 = 0');
            }

            return $query->where(function (Builder $q) use ($scope) {
                if (!empty($scope['department_ids'])) {
                    $q->orWhereIn('department_id', $scope['department_ids']);
                }
                if (!empty($scope['program_ids'])) {
                    $q->orWhereIn('program_id', $scope['program_ids']);
                }
                if (!empty($scope['course_ids'])) {
                    $q->orWhereIn('course_id', $scope['course_ids']);
                }
            });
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

    public static function requireSubmission(User $user, Submission $submission): void
    {
        abort_unless(self::canAccessSubmission($user, $submission), 403, 'You do not have access to this submission.');
    }

    public static function requireExam(User $user, Exam $exam): void
    {
        abort_unless(self::examsFor($user)->whereKey($exam->id)->exists(), 403, 'You do not have access to this exam.');
    }
}
