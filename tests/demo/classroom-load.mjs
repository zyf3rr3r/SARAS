import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { backend, storage } from "./environment.mjs";
import { rehearsal, uploadForm } from "./rehearsal.mjs";
import { skills } from "./workflow-api.mjs";

const sizes = [10, 25, 40, 50, 100];
const arg = process.argv[2] ?? "10";
if (arg === "--ramp") {
  // Each stage gets new services and a unique storage tree. Stop on the first failure.
  for (const size of sizes) {
    const result = spawnSync(process.execPath, [process.argv[1], String(size)], { stdio: "inherit" });
    if (result.status !== 0) process.exit(1);
  }
  process.exit(0);
}
const classSize = Number(arg);
assert(sizes.includes(classSize), "Choose 10, 25, 40, 50, 100 or --ramp");
const total = classSize * skills.length;
const workers = 4;
function stats(times) {
  assert(times.length && times.every(n => Number.isFinite(n) && n >= 0));
  const ordered = [...times].sort((a, b) => a - b);
  const ms = p => Math.round(ordered[Math.ceil(p * times.length) - 1]);
  return { median: ms(0.5), p95: ms(0.95), max: ms(1) };
}

// Limit open sockets while keeping the four loopback HTTP servers busy.
async function batch(items, task, count = 12) {
  let i = 0;
  await Promise.all(Array.from({ length: count }, async () => {
    while (i < items.length) {
      const index = i++;
      await task(items[index], index);
    }
  }));
}

console.log("Starting synthetic classroom", { classSize, workers, total, model: "off" });
await rehearsal({ servers: 4, classSize }, async ({ exams, password, client, worker, env }) => {
  const participants = Array.from({ length: classSize }, (_, i) => ({ api: client(i), i }));
  // All clients share one IP. Respect the normal 20/minute sign-in limit.
  for (let start = 0; start < classSize; start += 20) {
    const wave = Date.now();
    await batch(participants.slice(start, start + 20), async person => {
      const { api, i } = person;
      const identifier = "2026-" + String(i + 1).padStart(5, "0");
      const { access_token: token, user } = await api("auth/login", null, { identifier, password });
      assert.equal(user.student_id, identifier);
      const list = await api("exams", token);
      assert.equal(list.length, 1);
      const [exam] = list;
      assert.equal(exam.id, i < Math.floor(classSize / 2) ? exams.A : exams.B);
      const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
      const { session } = await api("assessment-sessions/start", token, scope, 201);
      Object.assign(person, { token, user, scope, session: session.session_token, ids: new Set() });
    });
    console.log("Signed in", Math.min(start + 20, classSize));
    if (start + 20 < classSize) await delay(Math.max(0, wave + 63000 - Date.now()));
  }

  const pool = Array.from({ length: workers }, () => worker());
  const uploads = [];
  const start = Date.now();
  for (const skill of skills) {
    await batch(participants, async ({ api, token, user, scope, session, ids }) => {
      const tick = performance.now();
      const data = await api("submissions", token, uploadForm(scope.exam_id, skill), 201, session);
      uploads.push(performance.now() - tick);
      assert.equal(data.student_id, user.id);
      assert.equal(data.skill_area, skill);
      assert(!ids.has(data.id));
      ids.add(data.id);
    });
  }
  const accepted = Date.now();
  console.log("Accepted", uploads.length, "uploads, waiting for active workers.");
  await batch(participants, async ({ api, token, scope, session }) => {
    await api("submissions", token, uploadForm(scope.exam_id, "word"), 409, session);
    await api("assessment-sessions/complete", token, {}, 200, session);
  });

  const file = join(storage, "classroom.ndjson");
  let rows;
  const deadline = Date.now() + 20 * 60 * 1000;
  for (;;) {
    assert(!existsSync(join(storage, "classroom.failed")), "Grading job exhausted its retries");
    const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n").slice(0, -1) : [];
    assert(pool.every(p => p.exitCode === null && !p.signalCode), "Grading worker exited");
    if (lines.length >= total) {
      rows = lines.map(line => JSON.parse(line));
      break;
    }
    assert(Date.now() < deadline, "Incomplete queue: " + lines.length + "/" + total);
    await delay(1000);
  }
  assert.equal(rows.length, total);
  const verify = JSON.parse(execFileSync("php",
    ["-d", "variables_order=EGPCS", join(backend, "tests/Demo/entry.php"), "classroom-verify"],
    { cwd: backend, env, windowsHide: true, timeout: 60000, encoding: "utf8" }
  ));
  assert.deepEqual(verify, { submissions: total, provisional: total, files: total, scores: total,
    completions: total, failed: 0, jobs: 0 });
  await batch(participants, async ({ api, token, ids, user }) => {
    const submissions = await api("submissions", token);
    assert.equal(submissions.length, skills.length);
    for (const row of submissions) {
      assert(ids.delete(row.id));
      assert.equal(row.student_id, user.id);
      assert.equal(row.files.length, 1);
      assert.equal(row.final_score, null);
      assert.equal(row.ai_assessment, null);
      assert.deepEqual(row.criterion_scores, []);
    }
  });
  const end = Math.max(...rows.map(r => r.end));
  console.log(JSON.stringify({
    classSize, workers, ...verify, uploadMs: stats(uploads), waitMs: stats(rows.map(r => r.wait)),
    gradeMs: stats(rows.map(r => r.grade)), intakeMs: accepted - start,
    drainMs: Math.max(0, Math.round(end - accepted)), elapsedMs: Math.round(end - start),
    retries: rows.reduce((n, r) => n + r.attempt - 1, 0),
    peakWorkerMiB: Math.max(...rows.map(r => r.peak)) / 1048576,
  }));
});
