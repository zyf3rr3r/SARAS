<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RubricCriterion extends Model
{
    protected $fillable = ['rubric_id', 'skill_type', 'criteria', 'description', 'max_points', 'weight'];

    public function rubric() { return $this->belongsTo(Rubric::class); }
}
