import type { RoomAssignment } from "@/api/services";

export const ACADEMIC_PROGRAMS = ["BSIT", "BSCS", "BSIS", "BLIS"] as const;
export const YEAR_LEVELS = [1, 2, 3, 4] as const;

export type AcademicProgram = (typeof ACADEMIC_PROGRAMS)[number];
export type YearLevel = (typeof YEAR_LEVELS)[number];
export type ProgramFilter = "all" | "unspecified" | AcademicProgram;
export type YearLevelFilter = "all" | "unspecified" | `${YearLevel}`;

export interface RosterFilterState {
  program: ProgramFilter;
  yearLevel: YearLevelFilter;
  examId?: string;
  roomId?: string;
}

export function formatYearLevel(yearLevel: number | null | undefined): string {
  if (!yearLevel) return "Unspecified year";
  const suffix = yearLevel === 1 ? "st" : yearLevel === 2 ? "nd" : yearLevel === 3 ? "rd" : "th";
  return `${yearLevel}${suffix} Year`;
}

export function filterRosterRows(rows: RoomAssignment[], filters: RosterFilterState): RoomAssignment[] {
  return rows.filter((row) => {
    const matchesProgram =
      filters.program === "all" ||
      (filters.program === "unspecified" ? !row.program : row.program === filters.program);
    const matchesYearLevel =
      filters.yearLevel === "all" ||
      (filters.yearLevel === "unspecified"
        ? !row.year_level
        : String(row.year_level) === filters.yearLevel);
    const matchesExam =
      !filters.examId || filters.examId === "all" || String(row.exam_id) === filters.examId;
    const matchesRoom =
      !filters.roomId || filters.roomId === "all" || String(row.room?.id) === filters.roomId;

    return matchesProgram && matchesYearLevel && matchesExam && matchesRoom;
  });
}

export function hasActiveRosterFilters(filters: RosterFilterState): boolean {
  return [filters.program, filters.yearLevel, filters.examId, filters.roomId].some(
    (value) => value !== undefined && value !== "all"
  );
}
