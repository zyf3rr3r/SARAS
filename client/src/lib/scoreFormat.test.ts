import { describe, expect, it } from "vitest";
import { formatPoints, maxPointsOf, toPercentage } from "./scoreFormat";

describe("scoreFormat", () => {
  it("keeps the rubric maximum instead of assuming 100", () => {
    expect(maxPointsOf({ max_points: 20 })).toBe(20);
    expect(maxPointsOf({ max_points: "40" })).toBe(40);
  });

  it("leaves the maximum unavailable when it is missing or invalid", () => {
    expect(maxPointsOf(null)).toBeNull();
    expect(maxPointsOf({ max_points: null })).toBeNull();
    expect(maxPointsOf({ max_points: 0 })).toBeNull();
  });

  it("normalizes the reference results to percentages", () => {
    expect(toPercentage(14, 20)).toBe(70);
    expect(toPercentage(15, 20)).toBe(75);
    expect(toPercentage(30, 40)).toBe(75);
  });

  it("formats scores at, above, and below 75 percent as ordinary points", () => {
    expect(formatPoints(14, 20)).toBe("14.0 / 20");
    expect(formatPoints(15, 20)).toBe("15.0 / 20");
    expect(formatPoints(16, 20)).toBe("16.0 / 20");
  });

  it("formats raw points over the real maximum", () => {
    expect(formatPoints(14, 20)).toBe("14.0 / 20");
    expect(formatPoints(7.5, 12.5)).toBe("7.5 / 12.5");
  });
});
