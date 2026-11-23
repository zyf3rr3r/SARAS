<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Carbon\Carbon;

class Exam extends Model
{
    use HasFactory;

    protected $fillable = [
        'revalida_cycle_id',
        'department_id',
        'program_id',
        'course_id',
        'name',
        'code',
        'year_level',
        'semester',
        'track',
        'required_skills_count',
        'date',
        'deadline',
        'status',
        'created_by',
    ];

    protected $appends = ['time_limit', 'target_skills_count'];

    public function getTargetSkillsCountAttribute(): int
    {
        if ($this->required_skills_count) {
            return (int) $this->required_skills_count;
        }

        if ($this->relationLoaded('skills') && $this->skills->isNotEmpty()) {
            return $this->skills->where('enabled', true)->count();
        }

        $yl = strtolower($this->year_level ?? '');
        if (str_contains($yl, '3') || str_contains($yl, '4') || str_contains($yl, 'third') || str_contains($yl, 'fourth')) {
            return 2;
        }

        return 3;
    }

    public function getTimeLimitAttribute()
    {
        if ($this->date && $this->deadline) {
            try {
                $start = Carbon::parse($this->date);
                $end = Carbon::parse($this->deadline);
                $diff = $start->diffInMinutes($end);
                return $diff > 0 ? $diff : 180;
            } catch (\Exception $e) {
                return 180;
            }
        }
        return 180;
    }

    public function skills() { return $this->hasMany(ExamSkill::class); }
    public function submissions() { return $this->hasMany(Submission::class); }
    public function rubrics() { return $this->hasMany(Rubric::class); }
    public function roomAssignments() { return $this->hasMany(RoomAssignment::class); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
    public function revalidaCycle() { return $this->belongsTo(RevalidaCycle::class, 'revalida_cycle_id'); }
    public function department() { return $this->belongsTo(Department::class, 'department_id'); }
    public function program() { return $this->belongsTo(Program::class, 'program_id'); }
    public function course() { return $this->belongsTo(Course::class, 'course_id'); }
}
