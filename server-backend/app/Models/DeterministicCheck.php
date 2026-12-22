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

    public static function overrideLabels(float $points, float $maximum): array
    {
        return match (true) {
            $points <= 0 => ['evaluation_status' => 'NOT_MET', 'status' => 'failed'],
            $points < $maximum => ['evaluation_status' => 'PARTIAL', 'status' => 'warning'],
            default => ['evaluation_status' => 'MET', 'status' => 'passed'],
        };
    }

    public function attributesToArray(): array
    {
        $attributes = parent::attributesToArray();
        // Older confirmations wrote MET for every submitted row. Correct the displayed
        // labels without rewriting the evidence or changing a released score.
        if (($attributes['evaluation_status'] ?? null) === 'MET'
            && isset($attributes['faculty_override_score'], $attributes['max_score'])) {
            return self::overrideLabels($attributes['faculty_override_score'], $attributes['max_score']) + $attributes;
        }
        return $attributes;
    }

    public function submission()
    {
        return $this->belongsTo(Submission::class);
    }

    public function criterion()
    {
        return $this->belongsTo(RubricCriterion::class, 'rubric_criterion_id');
    }
}
