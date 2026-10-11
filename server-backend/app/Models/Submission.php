<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Submission extends Model
{
    use HasFactory;

    protected $fillable = ['student_id', 'exam_id', 'skill_area', 'status', 'submitted_at'];

    public function student() { return $this->belongsTo(User::class, 'student_id'); }
    public function roomAssignments()
    {
        return $this->hasMany(RoomAssignment::class, 'student_user_id', 'student_id')
            ->whereNotNull('room_assignments.room_id')
            ->whereColumn('room_assignments.exam_id', 'submissions.exam_id');
    }
    public function exam() { return $this->belongsTo(Exam::class); }
    public function files() { return $this->hasMany(SubmissionFile::class); }
    public function deterministicChecks() { return $this->hasMany(DeterministicCheck::class); }
    public function aiAssessment() { return $this->hasOne(AiAssessment::class); }
    public function finalScore() { return $this->hasOne(FinalScore::class); }
}
