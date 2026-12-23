<?php

namespace App\Support;

/** Flag contradictions for faculty review without modifying any awarded points. */
final class FeedbackReview
{
    public static function warnings(string $text, array $criteria): array
    {
        $warnings = [];
        $full = $criteria !== [];
        $shortfall = false;
        $known = [];
        foreach ($criteria as $criterion) {
            $known[] = strtoupper((string) ($criterion['criterion_code'] ?? ''));
            $points = $criterion['awarded'] ?? null;
            $max = $criterion['maximum'] ?? null;
            $resolved = is_numeric($points) && is_numeric($max) && $max > 0
                && !in_array($criterion['status'] ?? '', ['NEEDS_REVIEW', 'ERROR'], true);
            $full = $full && $resolved && $points == $max;
            $shortfall = $shortfall || ($resolved && $points < $max);
        }
        if ($shortfall && preg_match('/\b(?:full (?:marks|credit)|perfect score|all (?:requirements|criteria) (?:are |were )?(?:met|satisfied)|no (?:points lost|deductions))\b/i', $text)) {
            $warnings[] = 'The explanation claims full credit but at least one criterion lost points.';
        }
        if ($full && preg_match('/\b(?:deduct(?:ed|ing)?|lost|loses?|subtract(?:ed)?)\s+[1-9]\d*(?:\.\d+)?\s*(?:points?|pts?)\b|\b[1-9]\d*(?:\.\d+)?\s*(?:points?|pts?)\s+(?:(?:was|were) )?(?:deducted|lost)\b/i', $text)) {
            $warnings[] = 'The explanation mentions a deduction despite full marks on every criterion.';
        }
        preg_match_all('/\b(?:WORD|DOCX|SS|XLSX|SHEET|SQL|DB|PROG|WEB)-\d{1,3}\b/i', $text, $matches);
        if (array_diff(array_map('strtoupper', $matches[0]), $known)) {
            $warnings[] = 'A cited criterion code does not appear in the assigned rubric.';
        }
        if (preg_match('/\b(?:plagiarized|plagiarised|plagiarism detected|copied from|cheated|ai-generated)\b/i', $text)) {
            $warnings[] = 'The explanation refers to authorship or misconduct. Verify it independently.';
        }
        return $warnings;
    }
}
