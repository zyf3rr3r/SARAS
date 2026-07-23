<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiAssessment extends Model
{
    protected $fillable = ['submission_id', 'model_used', 'score', 'confidence', 'feedback', 'rubric_breakdown', 'assessed_at'];
    protected $casts = ['rubric_breakdown' => 'array'];

    public function submission() { return $this->belongsTo(Submission::class); }
}
