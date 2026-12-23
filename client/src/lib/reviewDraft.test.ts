import { expect, it } from "vitest";
import { compareReviews, loadedReview } from "./reviewDraft";

it("excludes flagged AI text from the official draft but preserves staff feedback", () => {
  const ai_assessment = { feedback: "Full marks", provenance: { feedback_warnings: ["Contradiction"] } };
  expect(loadedReview({ ai_assessment }).feedback).toBe("");
  expect(loadedReview({ ai_assessment, final_score: { proctor_feedback: "Verified" } }).feedback).toBe("Verified");
});

const baseline = loadedReview({
  criterion_scores: [{ criterion_id: 1, criterion_code: "A", awarded_points: 2, max_points: 5 }],
  final_score: { proctor_feedback: "Initial" },
});

it("keeps untouched scores and new feedback from another evaluator", () => {
  const mine = { ...baseline, remark: "My reason", supportingEvidence: "Line 4" };
  const other = { ...baseline, feedback: "Rechecked", criteria: [{ ...baseline.criteria[0], awarded_points: 3 }] };
  const result = compareReviews(baseline, mine, other);
  expect(result.merged).toEqual({ ...other, remark: mine.remark, supportingEvidence: mine.supportingEvidence });
  expect(result.rows).toContainEqual({ label: "A points", saved: "3", mine: "2" });
});

it("can reapply zero and empty feedback only after comparison", () => {
  const mine = { ...baseline, feedback: "", criteria: [{ ...baseline.criteria[0], awarded_points: 0 }] };
  const other = { ...baseline, feedback: "Another comment" };
  expect(compareReviews(baseline, mine, other).merged).toEqual(mine);
  expect(other.feedback).toBe("Another comment");
});

it("blocks edits carried to a changed rubric", () => {
  const next = { ...baseline, criteria: [{ ...baseline.criteria[0], max_points: 10 }] };
  expect(compareReviews(baseline, baseline, next).sameRubric).toBe(false);
  expect(loadedReview({}).feedback).toBe("");
});
