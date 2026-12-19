<?php

namespace App\Models;

use App\Support\ImmutableAiEvaluationAttemptBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

class AiEvaluationAttempt extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'submission_id',
        'ai_assessment_id',
        'attempt_number',
        'actor_id',
        'trigger_source',
        'model_requested',
        'model_reported',
        'model_digest',
        'quantization',
        'prompt_version',
        'schema_version',
        'parser_version',
        'rubric_id',
        'rubric_version',
        'status',
        'inference_enabled',
        'think_enabled',
        'generation_settings',
        'input_sha256',
        'system_prompt_sha256',
        'response_sha256',
        'submission_file_hashes',
        'injection_signals_detected',
        'injection_signals',
        'rejected_proposals',
        'prompt_eval_count',
        'eval_count',
        'duration_ms',
        'error_message',
        'attempted_at',
    ];

    protected $casts = [
        'attempt_number'             => 'integer',
        'rubric_id'                  => 'integer',
        'rubric_version'             => 'integer',
        'inference_enabled'          => 'boolean',
        'think_enabled'              => 'boolean',
        'generation_settings'        => 'array',
        'submission_file_hashes'     => 'array',
        'injection_signals_detected' => 'boolean',
        'injection_signals'          => 'array',
        'rejected_proposals'         => 'array',
        'prompt_eval_count'          => 'integer',
        'eval_count'                 => 'integer',
        'duration_ms'                => 'integer',
        'attempted_at'               => 'datetime',
    ];

    protected static function booted(): void
    {
        static::updating(function (): void {
            throw new LogicException('AI evaluation attempt records are immutable and cannot be modified.');
        });

        static::deleting(function (): void {
            throw new LogicException('AI evaluation attempt records are append-only and cannot be deleted.');
        });
    }

    public function newEloquentBuilder($query): ImmutableAiEvaluationAttemptBuilder
    {
        return new ImmutableAiEvaluationAttemptBuilder($query);
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    public function aiAssessment(): BelongsTo
    {
        return $this->belongsTo(AiAssessment::class);
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
