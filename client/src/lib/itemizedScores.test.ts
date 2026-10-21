import { describe, expect, it } from "vitest";
import { getVerifiedItemizedScores } from "./itemizedScores";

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
});
