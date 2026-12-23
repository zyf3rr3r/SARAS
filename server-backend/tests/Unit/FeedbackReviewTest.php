<?php

namespace Tests\Unit;

use App\Support\FeedbackReview;
use PHPUnit\Framework\TestCase;

class FeedbackReviewTest extends TestCase
{
    public function test_flags_contradictory_deductions_and_unsupported_claims(): void
    {
        $full = [['criterion_code' => 'SQL-01', 'awarded' => 10, 'maximum' => 10]];
        $partial = [['criterion_code' => 'SQL-01', 'awarded' => 7, 'maximum' => 10]];
        $this->assertCount(1, FeedbackReview::warnings('Lost 3 points for sorting.', $full));
        $this->assertCount(1, FeedbackReview::warnings('All requirements were met.', $partial));
        $this->assertCount(2, FeedbackReview::warnings('SQL-99 was copied from another student.', $partial));
        $this->assertSame([], FeedbackReview::warnings('SQL-01 lost 3 points. Add ORDER BY.', $partial));
        $this->assertSame([], FeedbackReview::warnings('SQL-01 earned full credit.', $full));
        $this->assertSame([], FeedbackReview::warnings('No evidence yet.', []));
    }
}
