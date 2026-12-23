import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { digest, model, root } from "./environment.mjs";
import { skills } from "./workflow-api.mjs";

const practice = {
  word: { "WP-01": 4, "WP-02": 0, "WP-03": 0, "WP-04": 4, "WP-05": 4 },
  spreadsheet: { "SS-01": 4, "SS-02": 4, "SS-03": 4, "SS-04": 2.4, "SS-05": 0 },
  database: { "DB-01": 4, "DB-02": 0, "DB-03": 4, "DB-04": 4, "DB-05": 0 },
  programming: { "PROG-01": 4, "PROG-02": 4, "PROG-03": 8 },
};

const guide = {
  word: "Check for the missing Objectives heading and inconsistent body fonts.",
  spreadsheet: "Inspect the line formulas at D4 and D6 and the grand total at D7.",
  database: "Check the full_name length, the year filter and sort order.",
  programming: "Check behavior on zero and negative even values. Four of six calls pass.",
};

export function summarize(run) {
  assert.match(run, /^[0-9a-f]{16}$/);
  const dir = path.join(root, ".tmp_verify", "feedback", run);
  const attempts = readFileSync(path.join(dir, "attempts.jsonl"), "utf8").trim().split(/\r?\n/).map(x => JSON.parse(x));
  assert.equal(attempts.length, 24);
  const stats = [];
  const review = ["# Synthetic feedback review", "",
    "Use the original practice files. Review each explanation for factual errors, missed deductions, unnecessary disclosure and whether the student could act on the advice.",
    "This is an engineering check. The two partial code samples contain explanatory comments. Exact text matches measure repeatability only.", ""];
  for (const skill of skills) for (const complete of [true, false]) {
    const rows = attempts.filter(r => r.skill === skill && r.complete === complete);
    assert.deepEqual(rows.map(r => r.pass), [1, 2, 3]);
    const expected = Object.fromEntries(Object.entries(practice[skill]).map(([k, v]) =>
      [k, complete ? (k === "PROG-03" ? 12 : 4) : v]));
    const total = Object.values(expected).reduce((a, b) => a + b, 0);
    const variant = complete ? "full" : "partial";
    review.push("## " + skill + " / " + variant, "", complete ? "All checks pass." : guide[skill], "");
    for (const r of rows) {
      assert.equal(r.status, "completed");
      assert.equal(r.model, model);
      assert.equal(r.digest, digest);
      assert.equal(r.quantization, "Q4_K_M");
      assert.deepEqual(r.marks, expected);
      assert.equal(Number(r.total), total);
      assert(r.feedback?.trim() && r.justification?.trim());
      assert.match(r.response, /^[0-9a-f]{64}$/);
      assert.match(r.input, /^[0-9a-f]{64}$/);
      assert.equal(r.input, rows[0].input);
      assert(r.duration > 0);
      const text = r.justification + "\n" + r.feedback;
      assert(!/2026-000\d\d|@saras\.example\.test|(?:[a-f0-9]{64})/i.test(text), "Check for a practice identifier in the response.");
      review.push("### Pass " + r.pass, "", "    " + text.replaceAll("\n", "\n    "), "", "Reviewer notes", "");
    }
    const stat = { skill, variant, distinctFeedback: new Set(rows.map(r => r.feedback)).size,
      distinctResponses: new Set(rows.map(r => r.response)).size, durationMs: rows.map(r => r.duration) };
    stats.push(stat);
    console.log(skill, variant, stat.distinctFeedback, "distinct feedback texts in three passes");
  }
  writeFileSync(path.join(dir, "summary.json"), JSON.stringify(stats, null, 2));
  writeFileSync(path.join(dir, "review-template.md"), review.join("\n"));
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) summarize(process.argv[2]);
