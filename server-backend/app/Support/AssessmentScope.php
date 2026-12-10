<?php

namespace App\Support;

use App\Models\Exam;

final class AssessmentScope
{
    public const FORMATS = [
        'word' => ['docx'],
        'spreadsheet' => ['xlsx'],
        'database' => ['sql'],
        'programming' => ['py', 'java', 'c'],
    ];

    public static function formatsFor(string $competency, ?string $language = null): array
    {
        if ($competency === 'programming') {
            return match (strtolower(trim((string) $language))) {
                'py', 'python' => ['py'],
                'java' => ['java'],
                'c' => ['c'],
                default => self::FORMATS['programming'],
            };
        }
        return self::FORMATS[$competency] ?? [];
    }

    public static function mutableCompetencies(): array
    {
        return config('saras.enable_web_dev') === true
            ? [...array_keys(self::FORMATS), 'web_development']
            : array_keys(self::FORMATS);
    }

    public static function allows(string $competency): bool
    {
        return in_array($competency, self::mutableCompetencies(), true);
    }

    public static function requireMutableExam(Exam $exam): void
    {
        abort_if(
            $exam->skills()->whereNotIn('skill_type', self::mutableCompetencies())->exists(),
            422,
            'This examination contains a historical competency and is read-only.'
        );
    }
}
