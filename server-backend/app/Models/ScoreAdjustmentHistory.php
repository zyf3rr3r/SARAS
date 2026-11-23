<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

class ScoreAdjustmentHistory extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'submission_id',
        'submission_criterion_score_id',
        'rubric_criterion_id',
        'criterion_code',
        'criterion_name',
        'previous_score',
        'new_score',
        'max_points',
        'evaluator_id',
        'justification',
        'supporting_evidence',
        'created_at',
    ];

    protected $casts = [
        'previous_score' => 'float',
        'new_score'      => 'float',
        'max_points'     => 'float',
        'created_at'     => 'datetime',
    ];

    protected static function booted(): void
    {
        static::updating(function (): void {
            throw new LogicException('Score adjustment history records are immutable and append-only.');
        });

        static::deleting(function (): void {
            throw new LogicException('Score adjustment history records cannot be deleted.');
        });
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    public function criterionScore(): BelongsTo
    {
        return $this->belongsTo(SubmissionCriterionScore::class, 'submission_criterion_score_id');
    }

    public function rubricCriterion(): BelongsTo
    {
        return $this->belongsTo(RubricCriterion::class, 'rubric_criterion_id');
    }

    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluator_id');
    }
}
