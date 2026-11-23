<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserAccessScope extends Model
{
    protected $fillable = [
        'user_id',
        'department_id',
        'program_id',
        'course_id',
        'revalida_cycle_id',
        'scope_role',
        'can_edit_rubrics',
        'can_approve_rubrics',
        'can_modify_scores',
        'can_validate_scores',
        'can_release_results',
    ];

    protected $casts = [
        'can_edit_rubrics'    => 'boolean',
        'can_approve_rubrics' => 'boolean',
        'can_modify_scores'   => 'boolean',
        'can_validate_scores' => 'boolean',
        'can_release_results' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function revalidaCycle(): BelongsTo
    {
        return $this->belongsTo(RevalidaCycle::class);
    }
}
