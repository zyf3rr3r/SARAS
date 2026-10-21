/**
 * Score presentation helpers. The rubric maximum is data, never a constant:
 * SARAS preserves raw awarded points and the evaluated maximum, and derives percentages.
 * Records created before itemized scoring have no maximum and were entered on a 0-100 scale.
 */
export const LEGACY_MAX_POINTS = 100;

/** Percentage at or above which a competency is classified PASS. */
export const PASS_PERCENTAGE = 75;

export function maxPointsOf(finalScore?: { max_points?: number | string | null } | null): number {
  const max = Number(finalScore?.max_points);
  return Number.isFinite(max) && max > 0 ? max : LEGACY_MAX_POINTS;
}

export function toPercentage(score: number, max: number): number {
  return max > 0 ? Math.round((score / max) * 10000) / 100 : 0;
}

export function isPassing(percentage: number): boolean {
  return percentage >= PASS_PERCENTAGE;
}

/** "14.0 / 20" style label; the maximum drops trailing zeros. */
export function formatPoints(score: number, max: number): string {
  const maxLabel = Number.isInteger(max) ? String(max) : max.toFixed(1);
  return `${score.toFixed(1)} / ${maxLabel}`;
}
