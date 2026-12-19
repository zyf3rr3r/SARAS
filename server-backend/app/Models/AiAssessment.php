<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiAssessment extends Model
{
    protected $fillable = [
        'submission_id',
        'model_used',
        'model_digest',
        'status',
        'attempt_count',
        'score',
        'confidence',
        'justification',
        'feedback',
        'rubric_breakdown',
        'prompt_version',
        'provenance',
        'duration_ms',
        'error_message',
        'assessed_at',
    ];

    protected $casts = [
        'rubric_breakdown' => 'array',
        'provenance'       => 'array',
        'attempt_count'    => 'integer',
        'score'            => 'float',
        'confidence'       => 'float',
        'duration_ms'      => 'integer',
        'assessed_at'      => 'datetime',
    ];

    public function submission() { return $this->belongsTo(Submission::class); }
    public function attempts() { return $this->hasMany(AiEvaluationAttempt::class)->orderBy('attempt_number'); }
}
