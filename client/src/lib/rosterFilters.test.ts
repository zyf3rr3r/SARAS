import { describe, expect, it } from "vitest";
import type { RoomAssignment } from "@/api/services";
import { filterRosterRows, formatYearLevel, hasActiveRosterFilters } from "./rosterFilters";

const rows: RoomAssignment[] = [
  {
    id: 1,
    student_id: "S-1",
    student_name: "Student One",
    exam_id: 10,
    section: "BSIT 4-A",
    program: "BSIT",
    year_level: 4,
    room: { id: 20, name: "Lab A", time_slot: null },
    time_slot: null,
    date: null,
  },
  {
    id: 2,
    student_id: "S-2",
    student_name: "Student Two",
    exam_id: 11,
    section: null,
    program: null,
    year_level: null,
    room: { id: 21, name: "Lab B", time_slot: null },
    time_slot: null,
    date: null,
  },
];

describe("filterRosterRows", () => {
  it("combines program, year, exam, and room filters", () => {
    expect(
      filterRosterRows(rows, { program: "BSIT", yearLevel: "4", examId: "10", roomId: "20" })
    ).toEqual([rows[0]]);
    expect(
      filterRosterRows(rows, { program: "BSIT", yearLevel: "4", examId: "11", roomId: "20" })
    ).toEqual([]);
  });

  it("can isolate records with unspecified academic fields", () => {
    expect(filterRosterRows(rows, { program: "unspecified", yearLevel: "unspecified" })).toEqual([
      rows[1],
    ]);
  });
});

describe("roster filter presentation", () => {
  it("formats supported year levels and detects active filters", () => {
    expect(formatYearLevel(1)).toBe("1st Year");
    expect(formatYearLevel(4)).toBe("4th Year");
    expect(hasActiveRosterFilters({ program: "all", yearLevel: "all" })).toBe(false);
    expect(hasActiveRosterFilters({ program: "BSCS", yearLevel: "all" })).toBe(true);
  });
});
