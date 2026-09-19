<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TestCase extends Model
{
    protected $table = 'test_cases';

    protected $fillable = [
        'rubric_criterion_id',
        'input',
        'expected_output',
        'is_hidden',
        'points',
        'description',
    ];

    protected $casts = [
        'is_hidden' => 'boolean',
        'points'    => 'float',
    ];

    public function criterion(): BelongsTo
    {
        return $this->belongsTo(RubricCriterion::class, 'rubric_criterion_id');
    }
}
