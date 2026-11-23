<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FinalScore extends Model
{
    protected $fillable = [
        'submission_id',
        'rubric_id',
        'rubric_version',
        'awarded_points',
        'max_points',
        'unresolved_points',
        'rubric_score',
        'ai_score',
        'faculty_score',
        'proctor_score',
        'final_score',
        'percentage_score',
        'faculty_feedback',
        'proctor_feedback',
        'reviewed_by',
        'status',
        'confirmed_at',
        'is_released',
        'released_at',
        'released_by',
    ];

    protected $casts = [
        'is_released'       => 'boolean',
        'confirmed_at'      => 'datetime',
        'released_at'       => 'datetime',
        'awarded_points'    => 'float',
        'max_points'        => 'float',
        'unresolved_points' => 'float',
        'rubric_score'      => 'float',
        'final_score'       => 'float',
        'percentage_score'  => 'float',
        'proctor_score'     => 'float',
        'faculty_score'     => 'float',
        'ai_score'          => 'float',
    ];

    public function submission()
    {
        return $this->belongsTo(Submission::class);
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function releasedBy()
    {
        return $this->belongsTo(User::class, 'released_by');
    }
}
