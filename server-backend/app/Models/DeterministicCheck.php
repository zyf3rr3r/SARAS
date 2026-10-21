<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeterministicCheck extends Model
{
    protected $fillable = [
        'submission_id',
        'rubric_criterion_id',
        'criterion_code',
        'check_type',
        'eval_type',
        'status',
        'evaluation_status',
        'details',
        'parser_version',
        'score',
        'max_score',
        'ai_recommended_score',
        'faculty_override_score',
    ];

    protected $casts = [
        'details'                => 'array',
        'score'                  => 'float',
        'max_score'              => 'float',
        'ai_recommended_score'   => 'float',
        'faculty_override_score' => 'float',
    ];

    public function submission()
    {
        return $this->belongsTo(Submission::class);
    }

    public function criterion()
    {
        return $this->belongsTo(RubricCriterion::class, 'rubric_criterion_id');
    }
}
