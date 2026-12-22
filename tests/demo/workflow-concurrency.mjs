// A fresh worker loads current PHP code without restarting the user's demo.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { backend, environment, host, localPort, preflight, runtime, secret, stopDatabases, storage } from "./environment.mjs";
import { demoLogin, sample, skills } from "./workflow-api.mjs";

await demoLogin();
const serviceLog = readFileSync(path.join(runtime, "services.log"), "utf8");
const port = serviceLog.match(/Listening on 127\.0\.0\.1:(\d+) \(version /)?.[1];
assert(port, "Missing demo Ollama port.");
const python = preflight();
const children = [];
const php = ["-d", "variables_order=EGPCS", path.join(backend, "tests/Demo/entry.php")];

async function waitUntil(fn, timeout) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await fn()) return;
    await delay(250);
  }
  throw Error("Timed out waiting for demo regression check.");
}

try {
  const env = environment(python, "http://" + host + ":" + port);
  const options = { cwd: backend, env, windowsHide: true };
  const password = secret().slice(0, 20);
  const exams = JSON.parse(execFileSync("php", [...php, "seed"], {
    ...options, env: { ...env, SARAS_DEMO_PASSWORD: password }, timeout: 150000, encoding: "utf8",
  }));
  const address = host + ":" + await localPort();
  children.push(spawn("php", [...php.slice(0, 2), "-S", address, "-t", path.join(storage, "empty"), php[2]],
    { ...options, stdio: "ignore" }));
  async function api(route, token, body, status = 200, session, method = body ? "POST" : "GET") {
    const form = body instanceof FormData;
    const response = await fetch("http://" + address + "/api/" + route, {
      method,
      headers: { "X-Demo-Proxy": env.SARAS_DEMO_PROXY, Accept: "application/json",
        ...(token && { Authorization: "Bearer " + token }),
        ...(session && { "X-Assessment-Session-Token": session }),
        ...(!form && { "Content-Type": "application/json" }) },
      body: form ? body : JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, status, route + " HTTP " + response.status);
    return response.json();
  }
  await waitUntil(() => api("health").then(r => r.status === "ok", () => false), 20000);
  const signIn = identifier => api("auth/login", null, { identifier, password });
  const admin = await signIn("admin@saras.example.test");
  const edp = await signIn("edp@saras.example.test");
  const created = await api("admin/users", admin.access_token, {
    name: "Temporary Evaluator", email: "temporary@saras.example.test", role: "proctor", password,
  }, 201);
  const temp = await signIn(created.email);
  assert.equal(temp.user.role, "proctor");
  const room = await api("admin/rooms", edp.access_token, { name: "Temporary room", capacity: 8 }, 201);
  assert.equal(room.capacity, 8);
  const draft = await api("exams", admin.access_token, {
    name: "Temporary practice", code: "DEMO-DRAFT", status: "draft", required_skills_count: 4,
    skills: skills.map(skill_type => ({ skill_type, enabled: true })),
  }, 201);
  assert.equal(draft.skills.length, 4);
  assert.equal(draft.rubrics[0].status, "draft");
  const updated = await api("exams/" + draft.id, edp.access_token,
    { name: "Updated practice" }, 200, null, "PUT");
  assert.equal(updated.name, "Updated practice");
  const assignments = await api("admin/room-assignments", edp.access_token);
  const spare = assignments.find(a => a.student_id === "2026-00001");
  const reassign = { assignment_ids: [spare.id], room_id: spare.room_id, exam_id: exams.A };
  const assign = id => ({ ...reassign, proctor_user_id: id });
  const route = "admin/proctor-rosters/bulk-assign";
  await api(route, edp.access_token, assign(admin.user.id), 422);
  const changed = await api(route, edp.access_token, assign(created.id));
  assert.equal(changed.updated, 1);
  assert.deepEqual((await api("proctor/roster", temp.access_token)).map(r => r.id), [spare.id]);
  console.log("Admin created an evaluator and draft exam. EDP updated the exam, created a room and assigned a proctor.");
  const staff = await signIn("proctor@saras.example.test");
  const student = await signIn("2026-00002");
  const token = staff.access_token;
  const exam = (await api("exams", token)).find(e => e.id === exams.A);
  const scope = { exam_id: exams.A, cycle_id: exam.revalida_cycle_id };
  const { session } = await api("assessment-sessions/start", student.access_token, scope, 201);
  function upload(auth, skill, status) {
    const { name, bytes } = sample(skill, true);
    const body = new FormData();
    body.set("exam_id", String(scope.exam_id));
    body.set("skill_area", skill);
    body.set("file", new Blob([bytes]), name);
    return api("submissions", auth, body, status, session.session_token);
  }
  const first = await upload(student.access_token, "word", 201);
  const worker = spawn("php", [...php, "worker"], { ...options, stdio: "ignore" });
  children.push(worker);
  const log = path.join(storage, "logs/laravel.log");
  await waitUntil(() => existsSync(log) && readFileSync(log, "utf8").includes('"status": "ai_grading"'), 30000);
  const started = Date.now();
  await api("proctor/students/" + student.user.id + "/release", token, scope, 422);
  console.log("Release rejected during inference in", Date.now() - started, "ms");
  const signedIn = await signIn(student.user.student_id);
  assert.equal(signedIn.user.id, student.user.id);
  console.log("Student signed back in during inference");
  const second = await upload(signedIn.access_token, "spreadsheet", 201);
  await upload(signedIn.access_token, "spreadsheet", 409);
  const review = () => api("proctor/submissions/" + first.id + "/review", token);
  assert.equal((await review()).status, "queued", "The grading transaction must still be open.");
  console.log("Overlapping upload accepted and duplicate denied while the worker held the first submission");
  await waitUntil(async () => {
    const r = await review();
    if (r.status === "queued") return false;
    assert.equal(r.ai_assessment?.status, "completed");
    assert.equal(r.final_score?.awarded_points, 20);
    return true;
  }, 240000);
  for (const action of ["run_checks", "run_ai_assessment", "grading_completed"]) {
    const events = await api("admin/audit-logs?action=" + action, admin.access_token);
    assert.equal(events.data.filter(e => e.resource_id === first.id).length, 1, action);
  }
  console.log("Word 20/20 and exactly one audit entry for each stage");
  await waitUntil(async () => {
    const r = await api("proctor/submissions/" + second.id + "/review", token);
    if (r.status === "queued") return false;
    assert.equal(r.ai_assessment?.status, "completed");
    assert.equal(r.final_score?.awarded_points, 20);
    return true;
  }, 240000);
  const summary = await api("results/student/" + student.user.id + "/summary?" + new URLSearchParams(scope),
    signedIn.access_token);
  assert(!summary.is_released && summary.competencies.length === 4);
  for (const c of summary.competencies) assert.deepEqual(c.criteria, []);
  console.log("Spreadsheet 20/20, unreleased grading evidence hidden");
} finally {
  await Promise.all(children.map(async child => {
    if (child.exitCode != null || child.signalCode) return;
    const done = once(child, "exit");
    child.kill();
    await done;
  }));
  stopDatabases();
  rmSync(storage, { recursive: true, force: true, maxRetries: 3 });
}
