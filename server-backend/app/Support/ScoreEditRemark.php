<?php

namespace App\Support;

use App\Models\FinalScore;

class ScoreEditRemark
{
    public static function validate(FinalScore $finalScore, mixed $newScore, mixed $remark): ?string
    {
        $normalized = trim((string) ($remark ?? ''));
        $baseline = $finalScore->final_score ?? $finalScore->ai_score;
        $changed = $newScore !== null
            && ($baseline === null || round((float) $newScore, 2) !== round((float) $baseline, 2));

        abort_if($changed && $normalized === '', 422, 'An internal remark is required when the score changes.');

        return $normalized === '' ? null : $normalized;
    }
}
