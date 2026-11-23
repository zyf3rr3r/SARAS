import { describe, expect, it } from "vitest";
import { deriveItemizedScoring, getVerifiedItemizedScores } from "./itemizedScores";

describe("getVerifiedItemizedScores", () => {
  it("shows recorded criterion points when they reconcile with the final score", () => {
    expect(getVerifiedItemizedScores(85, 85, { document_structure: 30, formatting: 25, content_quality: 30 })).toEqual([
      { criterion: "Document structure", points: 30 },
      { criterion: "Formatting", points: 25 },
      { criterion: "Content quality", points: 30 },
    ]);
    expect(getVerifiedItemizedScores(85, "85.00", { DDL: 30, DML: 30, Constraints: 25 })).not.toBeNull();
  });

  it("does not pass off provisional points as an overridden final score", () => {
    expect(getVerifiedItemizedScores(88, 85, { DDL: 30, DML: 30, Constraints: 25 })).toBeNull();
  });

  it("rejects missing, invalid, and non-reconciling breakdowns", () => {
    expect(getVerifiedItemizedScores(85, 85, null)).toBeNull();
    expect(getVerifiedItemizedScores(85, 85, { DDL: 30, DML: 30 })).toBeNull();
    expect(getVerifiedItemizedScores(85, 85, { DDL: Number.NaN })).toBeNull();
  });

  it("derives total scores from rich criterion records with cycle, category, description, max points, and feedback", () => {
    const summary = deriveItemizedScoring(
      [
        {
          criterion_id: 11,
          assessment_cycle: "SY 2026-2027",
          category: "Spreadsheet",
          criterion: "Lookup Formulas",
          description: "Accurate XLOOKUP and IF formulas",
          awarded_points: 38,
          max_points: 40,
          criterion_feedback: "Minor cell reference issue",
        },
        {
          criterion_id: 12,
          assessment_cycle: "SY 2026-2027",
          category: "Spreadsheet",
          criterion: "Data Visualization",
          description: "Embedded charts and summary table",
          awarded_points: 52,
          max_points: 60,
          criterion_feedback: "Well-organized chart layout",
        },
      ],
      "SY 2026-2027",
      "Spreadsheet",
    );

    expect(summary).not.toBeNull();
    expect(summary?.calculated_total).toBe(90);
    expect(summary?.max_points).toBe(100);
    expect(summary?.percentage_score).toBe(90);
    expect(summary?.criteria[0].criterion_feedback).toBe("Minor cell reference issue");
  });
});
