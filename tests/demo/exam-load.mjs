import assert from "node:assert/strict";
import { rehearsal, uploadForm } from "./rehearsal.mjs";
import { sample, skills } from "./workflow-api.mjs";

const cohort = Array.from({ length: 10 }, (_, i) => i);
const durations = new Map();

async function measure(operation, request) {
  const start = performance.now();
  const value = await request();
  if (!durations.has(operation)) durations.set(operation, []);
  durations.get(operation).push(performance.now() - start);
  return value;
}

await rehearsal({ servers: 4 }, async ({ exams, password, client }) => {
  const students = await Promise.all(
    cohort.map(async index => {
      const api = client(index);
      const identifier = "2026-" + String(index + 1).padStart(5, "0");
      const { access_token: token, user } = await measure("Login", () =>
        api("auth/login", null, { identifier, password })
      );
      assert.equal(user.student_id, identifier);
      const list = await measure("Exam list", () => api("exams", token));
      assert.equal(list.length, 1);
      const [exam] = list;
      assert.equal(exam.id, index < 5 ? exams.A : exams.B);
      const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
      const { session } = await measure("Session start", () =>
        api("assessment-sessions/start", token, scope, 201)
      );
      return { api, token, scope, user, session: session.session_token };
    })
  );

  const ids = new Set();
  const started = performance.now();
  for (const skill of skills) {
    await Promise.all(
      students.map(async ({ api, token, scope, user, session }) => {
        const form = uploadForm(scope.exam_id, skill);
        const record = await measure("Upload", () => api("submissions", token, form, 201, session));
        assert.equal(record.status, "queued");
        assert.equal(record.student_id, user.id);
        assert.equal(Number(record.exam_id), scope.exam_id);
        assert.equal(record.skill_area, skill);
        assert(!ids.has(record.id));
        ids.add(record.id);
      })
    );
  }
  const elapsed = performance.now() - started;
  assert.equal(ids.size, 40);

  await Promise.all(
    students.map(async ({ api, token, scope, user, session }, i) => {
      const form = uploadForm(scope.exam_id, skills[i % skills.length]);
      await measure("Duplicate denied", () => api("submissions", token, form, 409, session));
      const rows = await measure("Submission list", () => api("submissions", token));
      assert.deepEqual(rows.map(r => r.skill_area).sort(), [...skills].sort());
      for (const row of rows) {
        assert(ids.delete(row.id));
        assert.equal(row.student_id, user.id);
        assert.equal(row.exam_id, scope.exam_id);
        assert.equal(row.files.length, 1);
        assert.equal(row.files[0].original_name, sample(row.skill_area, true).name);
        assert.equal(row.final_score, null);
        assert.equal(row.ai_assessment, null);
        assert.deepEqual(row.criterion_scores, []);
      }
      const route = "results/student/" + user.id + "/summary?" + new URLSearchParams(scope);
      const result = await measure("Summary", () => api(route, token));
      assert.equal(result.is_released, false);
      assert.equal(result.competencies.length, 4);
      for (const row of result.competencies) {
        assert.equal(row.status, "queued");
        assert.equal(row.score, null);
      }
      await measure("Session end", () => api("assessment-sessions/complete", token, {}, 200, session));
      await measure("Ended session denied", () =>
        api("submissions", token, uploadForm(scope.exam_id, "word"), 403, session)
      );
    })
  );
  assert.equal(ids.size, 0);
  for (const [name, times] of durations) {
    times.sort((a, b) => a - b);
    const ms = q => Math.round(times[Math.ceil(q * times.length) - 1]);
    console.log(name, times.length, "requests. Median", ms(0.5), "ms, p95", ms(0.95), "ms, max", ms(1), "ms");
  }
  console.log(
    "10 students, 2 exams, 4 PHP servers, 40 queued uploads in",
    Math.round(elapsed),
    "ms.",
    (40000 / elapsed).toFixed(2),
    "uploads/s. Grading paused."
  );
});
