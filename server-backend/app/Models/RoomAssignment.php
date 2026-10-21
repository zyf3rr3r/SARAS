<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RoomAssignment extends Model
{
    protected $fillable = [
        'student_id',
        'student_name',
        'exam_id',
        'student_user_id',
        'proctor_user_id',
        'section',
        'program',
        'year_level',
        'attendance_status',
        'seat_number',
        'room_id',
        'instructor_id',
        'time_slot',
        'date',
    ];

    protected $casts = [
        'year_level' => 'integer',
    ];

    public function room() { return $this->belongsTo(Room::class); }
    public function instructor() { return $this->belongsTo(Instructor::class); }
    public function exam() { return $this->belongsTo(Exam::class); }
    public function studentUser() { return $this->belongsTo(User::class, 'student_user_id'); }
    public function proctor() { return $this->belongsTo(User::class, 'proctor_user_id'); }
}
