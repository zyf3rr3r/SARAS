<?php

namespace App\Support;

use App\Models\AiAssessment;
use App\Models\FinalScore;

class ItemizedScores
{
    public static function forFinalScore(?FinalScore $finalScore, ?AiAssessment $assessment): ?array
    {
        $official = $finalScore?->final_score;
        $aiScore = $assessment?->score;
        $breakdown = $assessment?->rubric_breakdown;
        if (!is_numeric($official) || !is_numeric($aiScore) || !is_array($breakdown) || $breakdown === []) {
            return null;
        }

        if (!is_finite((float) $official) || !is_finite((float) $aiScore)) {
            return null;
        }

        $officialCents = (int) round((float) $official * 100);
        if ((int) round((float) $aiScore * 100) !== $officialCents) {
            return null;
        }

        $rows = [];
        $totalCents = 0;
        foreach ($breakdown as $criterion => $points) {
            $label = trim(str_replace(['_', '-'], ' ', (string) $criterion));
            if ($label === '' || !is_numeric($points) || !is_finite((float) $points) || (float) $points < 0 || (float) $points > 100) {
                return null;
            }
            $rows[] = ['criterion' => ucfirst($label), 'points' => (float) $points];
            $totalCents += (int) round((float) $points * 100);
        }

        return $totalCents === $officialCents ? $rows : null;
    }
}
