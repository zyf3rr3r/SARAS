<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Exam extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'code', 'year_level', 'date', 'deadline', 'status', 'created_by'];

    public function skills() { return $this->hasMany(ExamSkill::class); }
    public function submissions() { return $this->hasMany(Submission::class); }
    public function rubrics() { return $this->hasMany(Rubric::class); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
