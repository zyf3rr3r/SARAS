import { describe, expect, it } from "vitest";
import { formatPoints, isPassing, maxPointsOf, toPercentage } from "./scoreFormat";

describe("scoreFormat", () => {
  it("keeps the rubric maximum instead of assuming 100", () => {
    expect(maxPointsOf({ max_points: 20 })).toBe(20);
    expect(maxPointsOf({ max_points: "40" })).toBe(40);
  });

  it("falls back to a 0-100 scale only for legacy records", () => {
    expect(maxPointsOf(null)).toBe(100);
    expect(maxPointsOf({ max_points: null })).toBe(100);
    expect(maxPointsOf({ max_points: 0 })).toBe(100);
  });

  it("normalizes the reference results to percentages", () => {
    expect(toPercentage(14, 20)).toBe(70);
    expect(toPercentage(15, 20)).toBe(75);
    expect(toPercentage(30, 40)).toBe(75);
  });

  it("classifies PASS/RETAKE on the percentage with an inclusive 75% boundary", () => {
    expect(isPassing(toPercentage(14, 20))).toBe(false);
    expect(isPassing(toPercentage(15, 20))).toBe(true);
    expect(isPassing(toPercentage(74.9, 100))).toBe(false);
  });

  it("formats raw points over the real maximum", () => {
    expect(formatPoints(14, 20)).toBe("14.0 / 20");
    expect(formatPoints(7.5, 12.5)).toBe("7.5 / 12.5");
  });
});
