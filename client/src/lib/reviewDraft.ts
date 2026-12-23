import type { ItemizedCriterionScore } from "@/api/services";

export type ReviewDraft = {
  score: string;
  criteria: ItemizedCriterionScore[];
  feedback: string;
  remark: string;
  supportingEvidence: string;
};

export function loadedReview(data: any): ReviewDraft {
  const criteria: ItemizedCriterionScore[] = data.criterion_scores || data.itemized_scoring?.criteria || [];
  const score = data.itemized_scoring?.calculated_total ?? data.final_score?.faculty_score ??
    data.final_score?.final_score ?? data.ai_assessment?.score ?? "";
  return {
    score: String(score),
    criteria: criteria.map(c => ({ ...c, criterion_feedback: c.criterion_feedback ?? "" })),
    feedback: data.final_score?.proctor_feedback ?? data.final_score?.faculty_feedback ??
      (data.ai_assessment?.provenance?.feedback_warnings?.length ? "" : data.ai_assessment?.feedback ?? ""),
    remark: "",
    supportingEvidence: "",
  };
}

// Only carry edits that were made locally. An untouched field must keep the
// other evaluator's latest value even if a different field is in conflict.
export function compareReviews(base: ReviewDraft, local: ReviewDraft, latest: ReviewDraft) {
  const rows: { label: string; saved: string; mine: string }[] = [];
  const sameRubric = latest.criteria.length === base.criteria.length && latest.criteria.every((c, i) => {
    const old = base.criteria[i];
    return old.criterion_id === c.criterion_id && old.criterion_code === c.criterion_code &&
      old.rubric_criterion_id === c.rubric_criterion_id && old.max_points === c.max_points;
  });
  function merge<T>(label: string, old: T, mine: T, saved: T) {
    if (saved !== mine) rows.push({ label, mine: String(mine ?? ""), saved: String(saved ?? "") });
    return mine === old ? saved : mine;
  }
  const merged = {
    score: latest.criteria.length ? latest.score : merge("Score", base.score, local.score, latest.score),
    feedback: merge("Feedback", base.feedback, local.feedback, latest.feedback),
    remark: merge("Justification", base.remark, local.remark, latest.remark),
    supportingEvidence: merge("Evidence", base.supportingEvidence, local.supportingEvidence, latest.supportingEvidence),
    criteria: latest.criteria.map((c, i) => {
      if (!sameRubric) return c;
      const [old, mine] = [base.criteria[i], local.criteria[i]];
      return {
        ...c,
        awarded_points: merge(c.criterion_code + " points", old.awarded_points, mine.awarded_points, c.awarded_points),
        criterion_feedback: merge(c.criterion_code + " feedback", old.criterion_feedback, mine.criterion_feedback, c.criterion_feedback),
      };
    }),
  };
  return { sameRubric, rows, merged };
}
