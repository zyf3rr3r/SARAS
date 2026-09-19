<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Carbon\Carbon;

class Exam extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'code', 'year_level', 'date', 'deadline', 'status', 'created_by'];

    protected $appends = ['time_limit'];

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
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
