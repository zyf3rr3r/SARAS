import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  backend, environment, host, id, localPort, preflight, root, secret, stopDatabases, storage, system,
} from "./environment.mjs";

const python = preflight();
const output = path.join(root, ".tmp_verify", "accuracy", id);
const generator = path.join(import.meta.dirname, "accuracy_samples.py");
execFileSync(python, ["-B", generator, output], { env: system, windowsHide: true });
const key = JSON.parse(readFileSync(path.join(output, "key.json")));
if (process.argv.length > 2) {
  const [flag, run] = process.argv.slice(2);
  assert(flag === "--replay" && /^[0-9a-f]{16}$/.test(run), "Expected --replay <previous run ID>");
  const previous = path.join(root, ".tmp_verify", "accuracy", run);
  const records = JSON.parse(readFileSync(path.join(previous, "results.json")));
  for (const row of key) {
    const file = path.join(row.student, row.file);
    const stored = records.find(r => r.student === row.student && r.skill === row.skill);
    const source = path.join(previous, file);
    assert.equal(createHash("sha256").update(readFileSync(source)).digest("hex"), stored.sha256, file);
    copyFileSync(source, path.join(output, file));
  }
  console.log("Replaying verified files from", run, "against the current answer key");
}
const students = Object.groupBy(key, row => row.student);
assert.equal(Object.keys(students).length, 10);
const php = ["-d", "variables_order=EGPCS"];
const entry = path.join(backend, "tests/Demo/entry.php");
const password = secret().slice(0, 20);
let server;

async function upload(address, proxy) {
  async function api(route, { token, body, session, status = 200 } = {}) {
    const form = body instanceof FormData;
    const response = await fetch("http://" + address + "/api/" + route, {
      method: body ? "POST" : "GET",
      headers: {
        "X-Demo-Proxy": proxy, Accept: "application/json",
        ...(token && { Authorization: "Bearer " + token }),
        ...(session && { "X-Assessment-Session-Token": session }),
        ...(!form && { "Content-Type": "application/json" }),
      },
      body: form ? body : JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(30000),
    });
    const result = await response.json();
    assert.equal(response.status, status, route + " HTTP " + response.status + " " + (result.message ?? ""));
    return result;
  }
  for (let attempt = 0; ; attempt++) {
    try {
      assert.equal((await api("health")).status, "ok");
      break;
    } catch (error) {
      if (attempt >= 30 || server.exitCode != null) throw error;
      await delay(300);
    }
  }
  for (const [identifier, rows] of Object.entries(students)) {
    assert.deepEqual(rows.map(row => row.skill).sort(), ["database", "programming", "spreadsheet", "word"]);
    const { access_token: token, user } = await api("auth/login", { body: { identifier, password } });
    assert.equal(user.student_id, identifier);
    const exams = await api("exams", { token });
    assert.equal(exams.length, 1);
    const [exam] = exams;
    assert.match(exam.code, /^DEMO-[AB]$/);
    const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
    const start = await api("assessment-sessions/start", { token, body: scope, status: 201 });
    const session = start.session.session_token;
    assert(session);
    for (const row of rows) {
      const bytes = readFileSync(path.join(output, identifier, row.file));
      row.sha256 = createHash("sha256").update(bytes).digest("hex");
      const body = new FormData();
      body.set("exam_id", String(exam.id));
      body.set("skill_area", row.skill);
      body.set("file", new Blob([bytes]), row.file);
      const created = await api("submissions", { token, session, body, status: 201 });
      assert.equal(created.status, "queued");
      assert.equal(created.skill_area, row.skill);
    }
    await api("assessment-sessions/complete", { token, session, body: {} });
    console.log(identifier, "submitted four files");
  }
}

function compare(measurements) {
  assert.equal(measurements.length, 40);
  const results = key.map(row => {
    const run = measurements.find(m => m.student === row.student && m.skill === row.skill);
    assert.equal(run.sha256, row.sha256);
    assert.equal(run.maximum, 20);
    assert.deepEqual(Object.keys(run.checks).sort(), Object.keys(row.expected).sort());
    const scores = Object.values(run.checks).map(check => check.score);
    const sum = values => Number(values.reduce((s, points) => s + points, 0).toFixed(2));
    assert.equal(run.awarded, sum(scores));
    assert.equal(run.total, scores.includes(null) ? null : run.awarded);
    const differences = Object.keys(row.expected).filter(code => run.checks[code].score !== row.expected[code]);
    return { ...row, ...run, expectedTotal: sum(Object.values(row.expected)), differences };
  });
  writeFileSync(path.join(output, "results.json"), JSON.stringify(results, null, 2));
  for (const [skill, rows] of Object.entries(Object.groupBy(results, r => r.skill))) {
    const errors = rows.filter(r => r.differences.length);
    const count = rows.reduce((n, r) => n + Object.keys(r.expected).length, 0);
    const different = errors.reduce((n, r) => n + r.differences.length, 0);
    console.log(skill, rows.length - errors.length + "/10 exact files,", (count - different) + "/" + count, "criteria");
    for (const r of errors) {
      console.log(" ", r.student, r.case, "expected", r.expectedTotal, "received", r.total ?? "review", r.differences);
    }
  }
  console.log("Results saved in", output);
  if (results.some(r => r.differences.length)) process.exitCode = 1;
}

try {
  // The exam assigns no AI points. Keep the model endpoint closed and leave the queue unstarted.
  const env = environment(python, "http://127.0.0.1:1");
  const options = { cwd: backend, env, windowsHide: true, encoding: "utf8" };
  execFileSync("php", [...php, entry, "seed-accuracy"], {
    ...options, env: { ...env, SARAS_DEMO_PASSWORD: password }, timeout: 180000,
  });
  const address = host + ":" + await localPort();
  server = spawn("php", [...php, "-S", address, "-t", path.join(storage, "empty"), entry],
    { ...options, stdio: "ignore" });
  await upload(address, env.SARAS_DEMO_PROXY);
  console.log("Running deterministic grading and additional SQL and programming cases.");
  const lines = execFileSync("php", [...php, entry, "accuracy"], { ...options, timeout: 600000 });
  compare(lines.trim().split(/\r?\n/).map(line => JSON.parse(line)));
} catch (error) {
  if (error.stdout) console.error(error.stdout.toString().slice(-1200));
  throw error;
} finally {
  if (server?.pid && server.exitCode == null && !server.signalCode) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
  stopDatabases();
  assert.equal(storage, path.join(backend, "storage/framework/testing", "demo-" + id));
  rmSync(storage, { recursive: true, force: true, maxRetries: 3 });
}
