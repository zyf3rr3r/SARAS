<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RevalidaCycle extends Model
{
    use HasFactory;

    protected $table = 'revalida_cycles';

    protected $fillable = [
        'school_year_label',
        'start_date',
        'end_date',
        'status',
        'is_active',
        'description',
    ];

    protected $casts = [
        'is_active'  => 'boolean',
        'start_date' => 'date',
        'end_date'   => 'date',
    ];

    public function exams()
    {
        return $this->hasMany(Exam::class, 'revalida_cycle_id');
    }

    public function studentAssignments()
    {
        return $this->hasMany(StudentRevalidaAssignment::class, 'revalida_cycle_id');
    }

    public function activeSessions()
    {
        return $this->hasMany(ActiveAssessmentSession::class, 'revalida_cycle_id');
    }

    public static function activeCycle(): ?self
    {
        return static::where('is_active', true)->first()
            ?? static::where('status', 'active')->first()
            ?? static::latest()->first();
    }
}
