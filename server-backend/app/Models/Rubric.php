<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Rubric extends Model
{
    protected $fillable = ['exam_id', 'created_by', 'version', 'name'];

    public function exam() { return $this->belongsTo(Exam::class); }
    public function criteria() { return $this->hasMany(RubricCriterion::class); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
