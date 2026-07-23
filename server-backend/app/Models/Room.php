<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Room extends Model
{
    protected $fillable = ['name', 'capacity', 'time_slot'];

    public function assignments() { return $this->hasMany(RoomAssignment::class); }
}
