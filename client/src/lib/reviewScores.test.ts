import { describe, expect, it } from "vitest";
import type { ItemizedCriterionScore } from "@/api/services";
import { prepareReviewScores } from "./reviewScores";

function criterion(id: number, points: number | null): ItemizedCriterionScore {
  return {
    criterion_id: id,
    rubric_criterion_id: id + 10,
    criterion_code: "C" + id,
    criterion: "Check " + id,
    assessment_cycle: "Practice",
    category: "Programming",
    description: "",
    max_points: 4,
    awarded_points: points,
  };
}

describe("review score confirmation", () => {
  const original = [criterion(1, 0), criterion(2, 2.5)];

  it("sends every original mark with its identifiers and the reviewer's feedback", () => {
    const drafts = [original[0], { ...original[1], criterion_feedback: "One test failed." }];
    expect(prepareReviewScores(original, drafts, null, "", false)).toEqual({
      changed: false,
      payload: {
        criteria_scores: [
          { criterion_id: 1, rubric_criterion_id: 11, criterion_code: "C1", awarded_points: 0, criterion_feedback: null },
          { criterion_id: 2, rubric_criterion_id: 12, criterion_code: "C2", awarded_points: 2.5, criterion_feedback: "One test failed." },
        ],
      },
    });
  });

  it("requires an adjustment even if changes cancel out in the total", () => {
    const edits = [criterion(1, 1), criterion(2, 1.5)];
    expect(prepareReviewScores(original, edits, 2.5, "2.5", false)).toHaveProperty("error");
    expect(prepareReviewScores(original, edits, 2.5, "2.5", true)).toMatchObject({
      changed: true,
      payload: { criteria_scores: [{ awarded_points: 1 }, { awarded_points: 1.5 }] },
    });
  });

  it("never confirms a blank or unresolved mark as zero", () => {
    const missing = [criterion(1, null), original[1]];
    expect(prepareReviewScores(missing, original, null, "", false)).toHaveProperty("error");
    expect(prepareReviewScores(original, missing, 2.5, "", true)).toHaveProperty("error");
    expect(prepareReviewScores(missing, original, null, "", true)).toMatchObject({ changed: true });
  });

  it("rejects missing and reordered rows", () => {
    expect(prepareReviewScores(original, [], 2.5, "2.5", false)).toHaveProperty("error");
    expect(prepareReviewScores(original, [...original].reverse(), 2.5, "2.5", true)).toHaveProperty("error");
  });

  it("includes a real zero total on reviews without itemized marks", () => {
    expect(prepareReviewScores([], [], 0, "0", false)).toEqual({ payload: { faculty_score: 0 }, changed: false });
    expect(prepareReviewScores([], [], null, "", false)).toHaveProperty("error");
    expect(prepareReviewScores([], [], 0, "4", false)).toHaveProperty("error");
    expect(prepareReviewScores([], [], 0, "4", true)).toEqual({ payload: { faculty_score: 4 }, changed: true });
  });
});
