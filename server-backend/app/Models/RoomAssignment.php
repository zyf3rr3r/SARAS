<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RoomAssignment extends Model
{
    protected $fillable = [
        'student_id',
        'student_name',
        'section',
        'attendance_status',
        'seat_number',
        'room_id',
        'instructor_id',
        'time_slot',
        'date',
    ];

    public function room() { return $this->belongsTo(Room::class); }
    public function instructor() { return $this->belongsTo(Instructor::class); }
}
