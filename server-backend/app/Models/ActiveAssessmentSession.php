<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ActiveAssessmentSession extends Model
{
    use HasFactory;

    protected $table = 'active_assessment_sessions';

    protected $hidden = ['session_token'];

    protected $fillable = [
        'student_id',
        'revalida_cycle_id',
        'exam_id',
        'session_token',
        'started_at',
        'last_activity_at',
        'ended_at',
        'status',
        'ip_address',
        'device_info',
        'terminated_by_user_id',
        'termination_reason',
    ];

    protected $casts = [
        'started_at'       => 'datetime',
        'last_activity_at' => 'datetime',
        'ended_at'         => 'datetime',
    ];

    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function exam()
    {
        return $this->belongsTo(Exam::class, 'exam_id');
    }

    public function revalidaCycle()
    {
        return $this->belongsTo(RevalidaCycle::class, 'revalida_cycle_id');
    }

    public function terminatedBy()
    {
        return $this->belongsTo(User::class, 'terminated_by_user_id');
    }

    public function isActive(): bool
    {
        return $this->status === 'ACTIVE' && is_null($this->ended_at);
    }

    public function matchesToken(mixed $token): bool
    {
        return is_string($token) && hash_equals($this->session_token, $token);
    }
}
