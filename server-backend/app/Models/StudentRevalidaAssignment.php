<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StudentRevalidaAssignment extends Model
{
    use HasFactory;

    protected $table = 'student_revalida_assignments';

    protected $fillable = [
        'student_id',
        'revalida_cycle_id',
        'status',
        'assigned_by',
    ];

    public function student()
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function revalidaCycle()
    {
        return $this->belongsTo(RevalidaCycle::class, 'revalida_cycle_id');
    }

    public function assignedBy()
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }
}
