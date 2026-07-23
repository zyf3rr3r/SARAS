<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Instructor extends Model
{
    protected $fillable = ['name', 'department', 'email'];

    public function assignments() { return $this->hasMany(RoomAssignment::class); }
}
