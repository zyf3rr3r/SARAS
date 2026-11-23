import { describe, expect, it } from "vitest";
import { getAssessmentEvidence } from "./assessmentEvidence";
import type { DeterministicCheck } from "@/api/services";

const check = (overrides: Partial<DeterministicCheck>): DeterministicCheck => ({
  id: 1,
  submission_id: 1,
  check_type: "formula_validation",
  status: "passed",
  score: null,
  details: null,
  ...overrides,
});

describe("getAssessmentEvidence", () => {
  it("shows no verification when the backend has recorded no checks", () => {
    expect(getAssessmentEvidence([])).toEqual([]);
  });

  it("preserves recorded check outcomes and does not invent details", () => {
    expect(getAssessmentEvidence([
      check({ status: "warning", details: { message: "Formula could not be evaluated." } }),
      check({ id: 2, check_type: "syntax_check", status: "skipped" }),
    ])).toEqual([
      { label: "formula validation", detail: "Formula could not be evaluated.", status: "warning" },
      { label: "syntax check", detail: "No check details recorded.", status: "skipped" },
    ]);
  });

  it("requires an explicit test outcome before displaying a pass", () => {
    expect(getAssessmentEvidence([check({ details: { results: [
      { description: "Case A", passed: true },
      { description: "Case B", passed: false, error: "Wrong output" },
      { description: "Case C" },
    ] } })]).map(({ status }) => status)).toEqual(["passed", "failed", "pending"]);
  });
});
