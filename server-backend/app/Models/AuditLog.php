<?php

namespace App\Models;

use App\Support\ImmutableAuditLogBuilder;
use Illuminate\Database\Eloquent\Model;
use LogicException;

class AuditLog extends Model
{
    protected $fillable = [
        'user_id',
        'action',
        'resource_type',
        'resource_id',
        'criterion_id',
        'exam_id',
        'department_id',
        'program_id',
        'old_values',
        'new_values',
        'remark',
        'supporting_evidence',
        'ip_address',
        'user_agent',
    ];

    protected $casts = [
        'old_values' => 'array',
        'new_values' => 'array',
    ];

    private const REDACTED_KEYS = [
        'password',
        'password_confirmation',
        'password_hash',
        'remember_token',
        'active_session_id',
        'token',
        'access_token',
        'reset_token',
        'secret',
        'api_key',
    ];

    protected static function booted(): void
    {
        static::creating(function (AuditLog $log): void {
            if (is_array($log->old_values)) {
                $log->old_values = self::sanitizePayload($log->old_values);
            }
            if (is_array($log->new_values)) {
                $log->new_values = self::sanitizePayload($log->new_values);
            }
            if ($log->ip_address === null && app()->bound('request')) {
                $log->ip_address = request()?->ip();
            }
            if ($log->user_agent === null && app()->bound('request')) {
                $log->user_agent = request()?->userAgent();
            }
            self::backfillScopeColumns($log);
        });

        static::updating(function (): void {
            throw new LogicException('Audit log records are immutable and cannot be modified.');
        });

        static::deleting(function (): void {
            throw new LogicException('Audit log records are append-only and cannot be deleted.');
        });
    }

    public function newEloquentBuilder($query): ImmutableAuditLogBuilder
    {
        return new ImmutableAuditLogBuilder($query);
    }

    public static function sanitizePayload(array $payload): array
    {
        $sanitized = [];
        foreach ($payload as $key => $value) {
            $lower = strtolower((string) $key);
            $isSensitive = false;
            foreach (self::REDACTED_KEYS as $needle) {
                if ($lower === $needle || str_contains($lower, $needle)) {
                    $isSensitive = true;
                    break;
                }
            }

            if ($isSensitive) {
                $sanitized[$key] = '[REDACTED]';
            } elseif (is_array($value)) {
                $sanitized[$key] = self::sanitizePayload($value);
            } else {
                $sanitized[$key] = $value;
            }
        }

        return $sanitized;
    }

    private static function backfillScopeColumns(AuditLog $log): void
    {
        if ($log->exam_id !== null && $log->department_id !== null) {
            return;
        }

        $exam = null;
        if ($log->exam_id !== null) {
            $exam = Exam::select(['id', 'department_id', 'program_id'])->find($log->exam_id);
        } elseif ($log->resource_type === 'Exam' && $log->resource_id) {
            $exam = Exam::select(['id', 'department_id', 'program_id'])->find($log->resource_id);
        } elseif ($log->resource_type === 'Submission' && $log->resource_id) {
            $sub = Submission::select(['id', 'exam_id'])->find($log->resource_id);
            if ($sub?->exam_id) {
                $exam = Exam::select(['id', 'department_id', 'program_id'])->find($sub->exam_id);
            }
        } elseif ($log->resource_type === 'Rubric' && $log->resource_id) {
            $rubric = Rubric::select(['id', 'exam_id'])->find($log->resource_id);
            if ($rubric?->exam_id) {
                $exam = Exam::select(['id', 'department_id', 'program_id'])->find($rubric->exam_id);
            }
        } elseif ($log->resource_type === 'RoomAssignment' && $log->resource_id) {
            $ra = RoomAssignment::select(['id', 'exam_id'])->find($log->resource_id);
            if ($ra?->exam_id) {
                $exam = Exam::select(['id', 'department_id', 'program_id'])->find($ra->exam_id);
            }
        } elseif ($log->resource_type === 'ActiveAssessmentSession' && $log->resource_id) {
            $sess = ActiveAssessmentSession::select(['id', 'exam_id'])->find($log->resource_id);
            if ($sess?->exam_id) {
                $exam = Exam::select(['id', 'department_id', 'program_id'])->find($sess->exam_id);
            }
        } elseif ($log->resource_type === 'FinalScore' && $log->resource_id) {
            $fs = FinalScore::select(['id', 'submission_id'])->find($log->resource_id);
            $sub = $fs?->submission_id ? Submission::select(['id', 'exam_id'])->find($fs->submission_id) : null;
            if ($sub?->exam_id) {
                $exam = Exam::select(['id', 'department_id', 'program_id'])->find($sub->exam_id);
            }
        }

        if ($exam) {
            $log->exam_id ??= $exam->id;
            $log->department_id ??= $exam->department_id;
            $log->program_id ??= $exam->program_id;
        }
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
