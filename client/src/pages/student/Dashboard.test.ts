import { describe, expect, it } from "vitest";
import type { Submission } from "@/api/services";
import { getDashboardCards } from "./Dashboard";

const extensions = {
  word: "docx",
  spreadsheet: "xlsx",
  database: "sql",
  programming: "py",
};
const skills = Object.keys(extensions) as (keyof typeof extensions)[];
const scope = { student_id: 7, exam_id: 12 };

function summary(status = "not_started", released = false) {
  return {
    ...scope,
    is_released: released,
    required_competencies: skills,
    competencies: skills.map(key => ({
      key,
      name: key,
      desc: "",
      score: released ? 0 : null,
      max_score: 20,
      is_verified: status === "graded",
      is_released: released,
      status,
    })),
  };
}

function submission(skill: keyof typeof extensions, status = "submitted"): Submission {
  const id = skills.indexOf(skill) + 1;
  return {
    ...scope,
    id,
    skill_area: skill,
    status,
    submitted_at: "2026-12-22T10:00:00Z",
    files: [
      {
        id,
        original_name: `${skill}.${extensions[skill]}`,
        submission_id: id,
        file_type: extensions[skill],
        file_size: 42,
      },
    ],
  };
}

describe("Student dashboard submission status", () => {
  it.each(["not_started", "pending", "submitted"])(
    "keeps all four empty rows pending when the summary says %s",
    status => {
      const rows = getDashboardCards([], summary(status));
      expect(rows.map(row => row.key)).toEqual(skills);
      for (const row of rows) {
        expect(row.sub).toBeUndefined();
        expect(row.statusInfo).toEqual({ status: "pending", label: "Pending" });
      }
    }
  );

  it("counts only files for this student, exam and competency", () => {
    const rows = getDashboardCards([
      { ...submission("word"), student_id: 8 },
      submission("spreadsheet"),
      { ...submission("database"), exam_id: 13 },
      { ...submission("programming"), files: [] },
    ], summary());
    expect(rows.filter(row => row.sub).map(row => row.key)).toEqual(["spreadsheet"]);
    expect(rows.map(row => row.statusInfo.label)).toEqual([
      "Pending", "Submitted", "Pending", "Pending",
    ]);
  });

  it("matches mixed uploads by competency even when they arrive out of order", () => {
    const rows = getDashboardCards([
      submission("programming", "queued"),
      submission("word", "graded"),
      submission("database", "provisional"),
    ], summary());
    expect(rows.map(row => [row.sub?.files?.[0].original_name, row.statusInfo.label])).toEqual([
      ["word.docx", "Awaiting Release"],
      [undefined, "Pending"],
      ["database.sql", "In Review"],
      ["programming.py", "Queued"],
    ]);
  });

  it.each([
    ["submitted", "Submitted"],
    ["queued", "Queued"],
    ["checking", "In Review"],
    ["checked", "In Review"],
    ["ai_grading", "In Review"],
    ["provisional", "In Review"],
    ["flagged", "Needs review"],
    ["grading_failed", "Grading issue"],
    ["graded", "Awaiting Release"],
  ])("shows the %s file status independently for each skill", (status, label) => {
    for (const skill of skills) {
      const rows = getDashboardCards([submission(skill, status)], summary());
      for (const row of rows) {
        expect(row.statusInfo.label).toBe(row.key === skill ? label : "Pending");
        expect(row.score).toBeNull();
      }
    }
  });

  it("requires official release before displaying scores, including zero", () => {
    const files = skills.map(skill => submission(skill, "graded"));
    const result = summary("graded", true);
    const hidden = getDashboardCards(files, { ...result, is_released: false });
    for (const row of hidden) {
      expect(row.statusInfo.label).toBe("Awaiting Release");
      expect(row.score).toBeNull();
    }
    for (const row of getDashboardCards(files, result)) {
      expect(row.statusInfo.label).toBe("Released");
      expect(row.score).toBe(0);
    }
  });
});
