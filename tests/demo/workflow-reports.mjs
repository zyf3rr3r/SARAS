import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { runtime } from "./environment.mjs";
import { cases, demoLogin, request, skills } from "./workflow-api.mjs";

const login = await demoLogin();
const output = path.join(runtime, "results");
const report = JSON.parse(readFileSync(path.join(output, "scores.json"), "utf8"));

for (const [i, role] of ["edp", "admin", "program_chair", "dean"].entries()) {
  const { token } = await login(role);
  const exams = await request(token, "exams");
  const audit = await request(token, "admin/audit-logs?action=release_official_result");
  for (const s of cases) {
    const exam = exams.find(e => e.code === "DEMO-" + s.lab);
    const scenario = report.find(r => r.student === s.number);
    const entry = audit.data.filter(e => e.resource_id === exam.id && e.user?.role === s.reviewer);
    assert.equal(entry.length, 1, role + " expected a single release for " + exam.code);
    assert.equal(entry[0].new_values.released_final_score_ids.length, 4);
    const data = await request(token, "analytics/exam/" + exam.id + "/by-skill");
    for (const skill of skills) {
      assert.equal(data[skill].count, 1, "Exclude unreleased work");
      assert.equal(data[skill].avg_score, scenario.scores[skill] * 5);
      assert.equal(data[skill].error_count, 0);
    }
  }
  const s = cases[i % 2];
  const exam = exams.find(e => e.code === "DEMO-" + s.lab);
  if (i < 2) {
    const rows = await request(token, "admin/room-assignments");
    const room = rows.find(row => row.student_id === s.number && row.exam_id === exam.id);
    const pdf = await request(token, "admin/rooms/" + room.room_id + "/export-door-signage-pdf", { pdf: true });
    writeFileSync(path.join(output, exam.code + "-room.pdf"), pdf);
  } else {
    const pdf = await request(token, "analytics/exam/" + exam.id + "/export-roster-pdf", { pdf: true });
    writeFileSync(path.join(output, exam.code + "-roster.pdf"), pdf);
  }
  console.log(role, "both release records, official skill averages and", exam.code, "PDF passed");
}
