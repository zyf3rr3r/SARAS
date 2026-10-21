<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RubricCriterion extends Model
{
    protected $table = 'rubric_criteria';

    protected $fillable = [
        'rubric_id',
        'criterion_code',
        'skill_type',
        'eval_type',
        'criteria',
        'description',
        'rule_config',
        'max_points',
        'weight',
        'sort_order',
    ];

    protected $casts = [
        'rule_config' => 'array',
        'max_points'  => 'float',
        'weight'      => 'float',
        'sort_order'  => 'integer',
    ];

    public function rubric(): BelongsTo
    {
        return $this->belongsTo(Rubric::class);
    }

    public function testCases(): HasMany
    {
        return $this->hasMany(TestCase::class, 'rubric_criterion_id');
    }
}
