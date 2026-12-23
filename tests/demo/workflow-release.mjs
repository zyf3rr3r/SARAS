import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { digest, runtime } from "./environment.mjs";
import { cases, demoLogin, request, sample, skills, studentExam } from "./workflow-api.mjs";

const output = path.join(runtime, "results");
const points = {
  word: { "WP-01": 4, "WP-02": 0, "WP-03": 0, "WP-04": 4, "WP-05": 4 },
  spreadsheet: { "SS-01": 4, "SS-02": 4, "SS-03": 4, "SS-04": 2.4, "SS-05": 0 },
  database: { "DB-01": 4, "DB-02": 0, "DB-03": 4, "DB-04": 4, "DB-05": 0 },
  programming: { "PROG-01": 4, "PROG-02": 4, "PROG-03": 8 },
};
const report = [];
const login = await demoLogin();
const students = [];
mkdirSync(output, { recursive: true });

function expected(s, skill, code) {
  assert(Object.hasOwn(points[skill], code), code);
  return s.correct ? (code === "PROG-03" ? 12 : 4) : points[skill][code];
}

function total(s, skill) {
  return Object.keys(points[skill]).reduce((sum, code) => sum + expected(s, skill, code), 0);
}

function validateReview(s, review) {
  const skill = review.skill_area;
  assert.equal(review.student_id, s.user.id);
  assert.equal(review.exam_id, s.scope.exam_id);
  assert.equal(review.rubric_version, 1);
  assert.equal(review.files.length, 1);
  const { bytes } = sample(skill, s.correct);
  assert.equal(review.files[0].file_hash_sha256, createHash("sha256").update(bytes).digest("hex"));
  assert.equal(review.ai_assessment?.status, "completed", skill + " local feedback");
  assert.equal(review.ai_assessment.model_digest, digest);
  assert(review.ai_assessment.provenance.response_sha256);
  const checks = review.deterministic_checks;
  const codes = Object.keys(points[skill]).sort();
  assert.deepEqual(checks.map(c => c.criterion_code).sort(), codes);
  assert.deepEqual(review.criterion_scores.map(c => c.criterion_code).sort(), codes);
  for (const check of checks) {
    const code = check.criterion_code;
    const score = expected(s, skill, code);
    assert.equal(check.score, score, code + " points");
    assert.equal(check.evaluation_status, score === 0 ? "NOT_MET" : score < check.max_score ? "PARTIAL" : "MET", code);
    assert.equal(review.criterion_scores.find(c => c.criterion_code === code).awarded_points, score, code);
    const data = typeof check.details === "string" ? JSON.parse(check.details) : check.details;
    if (code === "PROG-03") {
      assert.equal(data.total_tests, 6);
      assert.equal(data.passed_tests, s.correct ? 6 : 4);
    }
    if (code === "SS-04" && !s.correct) assert.deepEqual(data.incorrect_formulas.map(f => f.cell).sort(), ["D4", "D6"]);
  }
  assert.equal(review.final_score.awarded_points, total(s, skill));
  assert.equal(review.final_score.max_points, 20);
  assert.equal(review.final_score.unresolved_points, 0);
  assert(review.review_revision);
  console.log(s.number, skill, review.final_score.awarded_points + "/20", review.status, "AI completed");
}

async function waitForReview(s, submission) {
  const until = Date.now() + 20 * 60 * 1000;
  const route = "proctor/submissions/" + submission.id + "/review";
  while (Date.now() < until) {
    const review = await request(s.staff.token, route);
    if (!["queued", "processing", "checking", "ai_grading"].includes(review.status)) {
      assert.notEqual(review.status, "grading_failed");
      validateReview(s, review);
      return review;
    }
    await delay(8000);
  }
  throw Error("Timed out waiting for " + submission.skill_area);
}

async function hidden(s) {
  const summary = await request(s.token, s.result("summary"));
  assert.equal(summary.is_released, false);
  assert.equal(summary.can_download_pdf, false);
  assert.equal(summary.competencies.length, 4);
  for (const c of summary.competencies) {
    assert.equal(c.score, null);
    assert.equal(c.percentage, null);
    assert.equal(c.feedback, null);
    assert.equal(c.itemized_scoring, null);
    assert.deepEqual(c.criteria, []);
  }
  await request(s.token, s.result("pdf"), { status: 403 });
  await request(s.token, "submissions/" + s.reviews[0].id + "/export-pdf", { status: 403 });
  return summary;
}

function confirmation(review) {
  return {
    review_revision: review.review_revision,
    criteria_scores: review.criterion_scores.map(({ criterion_id, awarded_points }) => ({ criterion_id, awarded_points })),
    feedback: "The submitted work was checked against the approved practice rubric.",
    remark: "Confirmed each criterion against the synthetic answer key.",
  };
}

async function confirmAndRelease(s) {
  const token = s.staff.token;
  const summary = await request(s.token, s.result("summary"));
  if (process.argv.includes("--verify-released")) {
    assert(summary.is_released, "Expected an already released demo result.");
    return;
  }
  assert(!summary.is_released, "This result has already been released.");
  await hidden(s);
  let pending = s.reviews.filter(r => !r.final_score.confirmed_at).length;
  if (pending) await request(token, s.release, { status: 422, body: s.scope });
  for (const r of s.reviews) {
    if (r.final_score.confirmed_at) continue;
    const route = "submissions/" + r.id + "/confirm-score";
    const body = confirmation(r);
    const confirmed = await request(token, route, { body });
    assert.equal(confirmed.final_score.final_score, total(s, r.skill_area));
    assert.equal(confirmed.final_score.reviewed_by, s.staff.user.id);
    assert(confirmed.final_score.confirmed_at && !confirmed.final_score.is_released);
    assert.notEqual(confirmed.review_revision, body.review_revision);
    pending--;
    if (pending === 1) {
      await request(token, route, { body, status: 409 });
      await request(token, s.release, { status: 422, body: s.scope });
    }
  }
  const ready = await hidden(s);
  assert(ready.is_complete && ready.competencies.every(c => c.is_verified));
  console.log(s.reviewer, "confirmed four scores, disclosure still blocked");
  const preview = await request(token, s.result("summary"));
  assert.equal(preview.competencies.length, 4);
  assert(preview.release_revision && !ready.release_revision);
  await request(token, s.release, { body: s.scope, status: 422 });
  const release = await request(token, s.release, {
    body: { ...s.scope, confirm_release: true, release_revision: preview.release_revision },
  });
  assert.equal(release.released_count, 4);
  assert.equal(release.already_released, false);
  const repeat = await request(token, s.release, { body: s.scope });
  assert(repeat.already_released && repeat.released_count === 0);
  console.log(s.reviewer, "released once, repeat released zero records");
}

async function verifyReleased(s) {
  const summary = await request(s.token, s.result("summary"));
  assert(summary.is_released && summary.can_download_pdf);
  assert.deepEqual(summary.competencies.map(c => c.key).sort(), [...skills].sort());
  const scores = {};
  for (const c of summary.competencies) {
    assert(c.is_verified && c.is_released);
    assert.equal(c.score, total(s, c.key));
    assert.equal(c.max_score, 20);
    assert.equal(c.percentage, total(s, c.key) * 5);
    assert.equal(c.criteria.length, Object.keys(points[c.key]).length);
    for (const row of c.criteria) assert.equal(row.awarded_points, expected(s, c.key, row.criterion_code));
    scores[c.key] = c.score;
  }
  const reportName = s.number + "-result.pdf";
  writeFileSync(path.join(output, reportName), await request(s.token, s.result("pdf"), { pdf: true }));
  for (const r of s.reviews) {
    const sheet = await request(s.token, "submissions/" + r.id + "/export-pdf", { pdf: true });
    writeFileSync(path.join(output, s.number + "-" + r.skill_area + ".pdf"), sheet);
  }
  const row = await request(s.staff.token, "proctor/submissions/" + s.reviews[0].id + "/review");
  await request(s.staff.token, "submissions/" + row.id + "/confirm-score", { status: 409, body: confirmation(row) });
  const other = students.find(o => o !== s);
  await request(other.token, s.result("pdf"), { status: 403 });
  await request(other.staff.token, s.result("pdf"), { status: 403 });
  report.push({ student: s.number, exam: "DEMO-" + s.lab, reviewer: s.reviewer, scores, reportName });
  console.log(s.number, "release verified, five PDFs downloaded, edits and cross-account downloads blocked");
}

for (const c of cases) {
  const s = await studentExam(login, c);
  s.staff = await login(s.reviewer);
  const submissions = await request(s.token, "submissions");
  assert.deepEqual(submissions.map(row => row.skill_area).sort(), [...skills].sort());
  s.reviews = [];
  for (const skill of skills) {
    s.reviews.push(await waitForReview(s, submissions.find(row => row.skill_area === skill)));
  }
  students.push(s);
}
for (const s of students) {
  await confirmAndRelease(s);
  await verifyReleased(s);
}
writeFileSync(path.join(output, "scores.json"), JSON.stringify(report, null, 2));
console.log("Results saved in " + output);
