export function maxPointsOf(finalScore?: { max_points?: number | string | null } | null): number | null {
  const max = Number(finalScore?.max_points);
  return Number.isFinite(max) && max > 0 ? max : null;
}

export function toPercentage(score: number, max: number): number {
  return max > 0 ? Math.round((score / max) * 10000) / 100 : 0;
}

/** "14.0 / 20" style label; the maximum drops trailing zeros. */
export function formatPoints(score: number, max: number): string {
  const maxLabel = Number.isInteger(max) ? String(max) : max.toFixed(1);
  return `${score.toFixed(1)} / ${maxLabel}`;
}
