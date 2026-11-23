<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Rubric extends Model
{
    protected $fillable = ['exam_id', 'created_by', 'version', 'name', 'status', 'approved_by', 'approved_at'];

    protected $casts = ['approved_at' => 'datetime'];

    public function exam() { return $this->belongsTo(Exam::class); }
    public function criteria() { return $this->hasMany(RubricCriterion::class); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
