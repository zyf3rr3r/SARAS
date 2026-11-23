<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SubmissionCriterionScore extends Model
{
    protected $fillable = [
        'submission_id',
        'rubric_id',
        'rubric_version',
        'rubric_criterion_id',
        'criterion_code',
        'category',
        'criterion_name',
        'criterion_description',
        'eval_type',
        'awarded_points',
        'max_points',
        'criterion_feedback',
        'source',
        'evaluated_by',
        'evaluated_at',
    ];

    protected $casts = [
        'rubric_version' => 'integer',
        'awarded_points' => 'float',
        'max_points'     => 'float',
        'evaluated_at'   => 'datetime',
    ];

    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    public function rubric(): BelongsTo
    {
        return $this->belongsTo(Rubric::class);
    }

    public function criterion(): BelongsTo
    {
        return $this->belongsTo(RubricCriterion::class, 'rubric_criterion_id');
    }

    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluated_by');
    }

    public function adjustments(): HasMany
    {
        return $this->hasMany(ScoreAdjustmentHistory::class, 'submission_criterion_score_id');
    }
}
