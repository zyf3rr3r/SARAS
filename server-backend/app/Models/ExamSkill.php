<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExamSkill extends Model
{
    protected $fillable = ['exam_id', 'skill_type', 'task_description', 'enabled'];

    public function exam() { return $this->belongsTo(Exam::class); }
}
