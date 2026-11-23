export interface ItemizedScore {
  id?: number;
  criterion_id?: number;
  criterion_code?: string;
  assessment_cycle?: string;
  category?: string;
  criterion: string;
  description?: string;
  awarded_points?: number | null;
  max_points?: number;
  points: number;
  criterion_feedback?: string | null;
}

export interface ItemizedCriterionRecord {
  id?: number;
  criterion_id?: number;
  rubric_criterion_id?: number | null;
  criterion_code?: string;
  assessment_cycle: string;
  category: string;
  criterion: string;
  description: string;
  eval_type?: string;
  awarded_points: number | null;
  max_points: number;
  points?: number | null;
  criterion_feedback?: string | null;
  source?: string;
}

export interface DerivedItemizedSummary {
  assessment_cycle: string;
  category: string;
  criteria: ItemizedCriterionRecord[];
  calculated_total: number | null;
  max_points: number;
  percentage_score: number | null;
}

export function deriveItemizedScoring(
  criteria: Partial<ItemizedCriterionRecord>[] | null | undefined,
  defaultCycle = "Active Cycle",
  defaultCategory = "Competency",
): DerivedItemizedSummary | null {
  if (!Array.isArray(criteria) || criteria.length === 0) return null;

  let awardedCents = 0;
  let maxCents = 0;
  let hasUnresolved = false;

  const normalized: ItemizedCriterionRecord[] = criteria.map((row, idx) => {
    const maxPts = typeof row.max_points === "number" && Number.isFinite(row.max_points) && row.max_points > 0
      ? row.max_points
      : 100;
    const rawAwarded = row.awarded_points ?? row.points ?? null;
    const awardedPts =
      rawAwarded !== null && rawAwarded !== undefined && Number.isFinite(Number(rawAwarded))
        ? Math.max(0, Math.min(maxPts, Number(rawAwarded)))
        : null;

    maxCents += Math.round(maxPts * 100);
    if (awardedPts === null) {
      hasUnresolved = true;
    } else {
      awardedCents += Math.round(awardedPts * 100);
    }

    return {
      id: row.id,
      criterion_id: row.criterion_id ?? row.rubric_criterion_id ?? row.id ?? idx + 1,
      rubric_criterion_id: row.rubric_criterion_id ?? null,
      criterion_code: row.criterion_code ?? `C${idx + 1}`,
      assessment_cycle: row.assessment_cycle || defaultCycle,
      category: row.category || defaultCategory,
      criterion: row.criterion || `Criterion ${idx + 1}`,
      description: row.description ?? "",
      eval_type: row.eval_type,
      awarded_points: awardedPts,
      max_points: maxPts,
      points: awardedPts,
      criterion_feedback: row.criterion_feedback ?? null,
      source: row.source,
    };
  });

  const maxPoints = Math.round(maxCents) / 100;
  const calculatedTotal = !hasUnresolved && maxPoints > 0 ? Math.round(awardedCents) / 100 : null;
  const percentageScore =
    calculatedTotal !== null && maxPoints > 0
      ? Math.round((calculatedTotal / maxPoints) * 10000) / 100
      : null;

  return {
    assessment_cycle: normalized[0]?.assessment_cycle || defaultCycle,
    category: normalized[0]?.category || defaultCategory,
    criteria: normalized,
    calculated_total: calculatedTotal,
    max_points: maxPoints,
    percentage_score: percentageScore,
  };
}

export function getVerifiedItemizedScores(
  finalScore: number | string | null | undefined,
  aiScore: number | string | null | undefined,
  breakdown: Record<string, number> | Partial<ItemizedCriterionRecord>[] | null | undefined,
): ItemizedScore[] | null {
  if (Array.isArray(breakdown) && breakdown.length > 0) {
    const summary = deriveItemizedScoring(breakdown);
    if (!summary || summary.calculated_total === null) return null;
    if (finalScore != null && String(finalScore).trim() !== "") {
      const official = Number(finalScore);
      if (Number.isFinite(official) && Math.round(official * 100) !== Math.round(summary.calculated_total * 100)) {
        return null;
      }
    }
    return summary.criteria.map((c) => ({
      id: c.id,
      criterion_id: c.criterion_id,
      criterion_code: c.criterion_code,
      assessment_cycle: c.assessment_cycle,
      category: c.category,
      criterion: c.criterion,
      description: c.description,
      awarded_points: c.awarded_points,
      max_points: c.max_points,
      points: c.awarded_points ?? 0,
      criterion_feedback: c.criterion_feedback,
    }));
  }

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
