import type { ItemizedCriterionScore, ReviewSubmissionPayload } from "@/api/services";

type ReviewScores =
  | { error: string }
  | { payload: ReviewSubmissionPayload; changed: boolean };

export function prepareReviewScores(
  original: ItemizedCriterionScore[],
  drafts: ItemizedCriterionScore[],
  baseline: number | null | undefined,
  score: string,
  override: boolean
): ReviewScores {
  if (original.length !== drafts.length || original.some((row, index) =>
    row.criterion_id !== drafts[index].criterion_id || row.criterion_code !== drafts[index].criterion_code
  )) {
    return { error: "The rubric changed. Reload this review before saving." };
  }

  const changedMessage = "You changed the points. Restore the original marks or use Save Adjusted Criterion Scores.";
  if (!original.length) {
    if (!score.trim() || !Number.isFinite(Number(score))) {
      return { error: "Enter a score before saving." };
    }
    const changed = baseline == null || Number(score) !== Number(baseline);
    if (!override && changed) return { error: changedMessage };
    return { payload: { faculty_score: Number(score) }, changed };
  }

  const criteria_scores = [];
  let changed = false;
  for (let index = 0; index < original.length; index++) {
    const row = original[index];
    const draft = drafts[index];
    const points = override ? draft.awarded_points : row.awarded_points;
    if (points == null || draft.awarded_points == null || !Number.isFinite(Number(points))) {
      return { error: "Enter an awarded score for each unresolved criterion before confirming." };
    }
    if (row.awarded_points == null || Number(row.awarded_points) !== Number(draft.awarded_points)) {
      if (!override) return { error: changedMessage };
      changed = true;
    }
    criteria_scores.push({
      criterion_id: row.criterion_id,
      rubric_criterion_id: row.rubric_criterion_id,
      criterion_code: row.criterion_code,
      awarded_points: Number(points),
      criterion_feedback: draft.criterion_feedback ?? null,
    });
  }
  return { payload: { criteria_scores }, changed };
}
