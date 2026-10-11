<?php

namespace App\Support;

use App\Models\Exam;
use App\Models\RoomAssignment;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class ProctorAccess
{
    public static function isAdministrator(User $user): bool
    {
        return $user->role === 'admin';
    }

    public static function canAccessAssignment(User $user, RoomAssignment $assignment): bool
    {
        if (self::isAdministrator($user)) {
            return true;
        }

        if ($user->role === 'proctor') {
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
            return $submission->student_id === $user->id;
        }

        return $user->role === 'proctor'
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

        if ($user->role === 'proctor') {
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

        if ($user->role === 'proctor') {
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
