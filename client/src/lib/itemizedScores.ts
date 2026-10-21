export interface ItemizedScore {
  criterion: string;
  points: number;
}

export function getVerifiedItemizedScores(
  finalScore: number | string | null | undefined,
  aiScore: number | string | null | undefined,
  breakdown: Record<string, number> | null | undefined,
): ItemizedScore[] | null {
  if (finalScore == null || aiScore == null || !breakdown || Array.isArray(breakdown)) return null;
  if (String(finalScore).trim() === "" || String(aiScore).trim() === "") return null;
  const official = Number(finalScore);
  const provisional = Number(aiScore);
  if (!Number.isFinite(official) || !Number.isFinite(provisional)) return null;

  const entries = Object.entries(breakdown);
  if (entries.length === 0) return null;

  const rows: ItemizedScore[] = [];
  let totalCents = 0;
  for (const [key, points] of entries) {
    const criterion = key.replace(/[_-]+/g, " ").trim();
    if (!criterion || typeof points !== "number" || !Number.isFinite(points) || points < 0 || points > 100) {
      return null;
    }
    rows.push({ criterion: criterion[0].toUpperCase() + criterion.slice(1), points });
    totalCents += Math.round(points * 100);
  }

  const officialCents = Math.round(official * 100);
  if (Math.round(provisional * 100) !== officialCents || totalCents !== officialCents) return null;
  return rows;
}
