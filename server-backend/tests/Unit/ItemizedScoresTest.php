<?php

namespace Tests\Unit;

use App\Models\AiAssessment;
use App\Models\FinalScore;
use App\Support\ItemizedScores;
use PHPUnit\Framework\TestCase;

class ItemizedScoresTest extends TestCase
{
    public function test_it_returns_recorded_points_when_they_match_the_final_score(): void
    {
        $score = new FinalScore(['final_score' => 85]);
        $assessment = new AiAssessment([
            'score' => 85,
            'rubric_breakdown' => ['query_syntax' => 30, 'query_logic' => 25, 'schema_design' => 30],
        ]);

        $this->assertSame([
            ['criterion' => 'Query syntax', 'points' => 30.0],
            ['criterion' => 'Query logic', 'points' => 25.0],
            ['criterion' => 'Schema design', 'points' => 30.0],
        ], ItemizedScores::forFinalScore($score, $assessment));
    }

    public function test_it_hides_breakdown_when_final_score_was_changed(): void
    {
        $score = new FinalScore(['final_score' => 88]);
        $assessment = new AiAssessment(['score' => 85, 'rubric_breakdown' => ['DDL' => 30, 'DML' => 30, 'Constraints' => 25]]);

        $this->assertNull(ItemizedScores::forFinalScore($score, $assessment));
    }

    public function test_it_hides_missing_or_unbalanced_points(): void
    {
        $score = new FinalScore(['final_score' => 85]);

        $this->assertNull(ItemizedScores::forFinalScore($score, null));
        $this->assertNull(ItemizedScores::forFinalScore($score, new AiAssessment([
            'score' => 85,
            'rubric_breakdown' => ['DDL' => 30, 'DML' => 30],
        ])));
    }
}
