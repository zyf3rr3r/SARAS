import { describe, expect, it } from "vitest";
import type { Submission } from "@/api/services";
import { getDashboardCards } from "./Dashboard";
import { submissionRows, uploadedFileFor } from "./studentSubmissions";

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
  it("uses the assignment's accepted formats, including a language-specific exam", () => {
    const config = skills.map(skill_type => ({
      skill_type,
      enabled: true,
      allowed_extensions: [extensions[skill_type]],
    }));
    expect(getDashboardCards([], summary(), config).map(row => row.badge))
      .toEqual([".DOCX", ".XLSX", ".SQL", ".PY"]);
    config[3].allowed_extensions = ["py", "java", "c"];
    expect(getDashboardCards([], summary(), config)[3].badge).toBe(".PY / .JAVA / .C");
  });

  it.each(skills)("opens the assigned exam, saved file and released result for %s", skill => {
    const file = submission(skill);
    const link = (rows: Submission[], released = false) =>
      getDashboardCards(rows, summary("graded", released)).find(row => row.key === skill)?.href;
    expect(link([])).toBe(`/student/submit?skill=${skill}&exam_id=12`);
    for (const status of ["queued", "grading_failed", "provisional", "graded"]) {
      expect(link([{ ...file, status }])).toBe(`/student/tracking?id=${file.id}`);
    }
    expect(link([file], true)).toBe(`/student/results?skill=${skill}`);
  });

  it("keeps unreadable submission lists distinct from a confirmed empty list", () => {
    expect(submissionRows([])).toEqual([]);
    expect(submissionRows({ data: [] })).toEqual([]);
    expect(() => submissionRows({ data: null })).toThrow();
    expect(() => submissionRows(undefined)).toThrow();
  });

  it("recovers only a receipt with a file for the selected student, exam and tab", () => {
    const saved = submission("database");
    const rows = [
      submission("spreadsheet"),
      { ...saved, exam_id: 15 },
      { ...saved, student_id: 3 },
      { ...saved, files: [] },
    ];
    expect(uploadedFileFor(rows, 7, 12, "database")).toBeUndefined();
    expect(uploadedFileFor([...rows, saved], 7, 12, "database")).toBe(saved);
  });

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
