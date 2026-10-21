<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiAssessment extends Model
{
    protected $fillable = [
        'submission_id',
        'model_used',
        'status',
        'score',
        'confidence',
        'justification',
        'feedback',
        'rubric_breakdown',
        'prompt_version',
        'duration_ms',
        'error_message',
        'assessed_at',
    ];

    protected $casts = [
        'rubric_breakdown' => 'array',
        'score'            => 'float',
        'confidence'       => 'float',
        'duration_ms'      => 'integer',
        'assessed_at'      => 'datetime',
    ];

    public function submission() { return $this->belongsTo(Submission::class); }
}
