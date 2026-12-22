import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { backend, runtime, site } from "./environment.mjs";

export const cases = [
  { lab: "A", number: "2026-00002", reviewer: "proctor", correct: true },
  { lab: "B", number: "2026-00004", reviewer: "faculty", correct: false },
];

export const skills = ["word", "spreadsheet", "database", "programming"];

export function sample(skill, correct) {
  const kind = correct ? "Correct" : "Buggy";
  const name = {
    word: correct ? "SARAS_Test07_Complete.docx" : "SARAS_Test05_Word_Processing_Sample.docx",
    spreadsheet: "SARAS_Spreadsheet_Test01_" + kind + ".xlsx",
    database: "SARAS_SQL_Test01_" + kind + ".sql",
    programming: "SARAS_Programming_01_" + kind + ".py",
  }[skill];
  return { name, bytes: readFileSync(path.join(backend, "tests/Fixtures/Evaluation", name)) };
}

export async function request(token, route, { body, status = 200, headers = {}, pdf = false } = {}) {
  const form = body instanceof FormData;
  const res = await fetch(site + "/api/" + route, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Accept: pdf ? "application/pdf" : "application/json",
      ...(token && { Authorization: "Bearer " + token }),
      ...(body && !form && { "Content-Type": "application/json" }),
      ...headers,
    },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(60000), redirect: "error",
  });
  assert([status].flat().includes(res.status), route + " returned HTTP " + res.status + ", expected " + status);
  if (res.status >= 400) {
    await res.body?.cancel();
    return res.status;
  }
  if (pdf) {
    assert.match(res.headers.get("content-type") ?? "", /^application\/pdf/i);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    assert.match(bytes.subarray(-128).toString(), /%%EOF\s*$/);
    return bytes;
  }
  return res.json();
}

export async function demoLogin() {
  assert.equal(site, "http://127.0.0.1:43100");
  const status = await fetch(site + "/__demo", { redirect: "error", signal: AbortSignal.timeout(8000) });
  const demo = await status.json();
  assert.equal(demo.status, "All four grading checks passed", "Wait for the isolated startup checks.");
  assert(skills.every(skill => demo.checks.some(c => c.skill === skill && c.ok && c.points === 20)));
  const file = readFileSync(path.join(runtime, "accounts.txt"), "utf8");
  assert(file.startsWith("SARAS Demo  " + site));
  const password = file.match(/^Shared demo password  (Demo-[a-f0-9]{12})$/m)?.[1];
  assert(password, "Missing current demo password.");
  return async role => {
    const student = cases.some(c => c.number === role);
    const identifier = student ? role : role + "@saras.example.test";
    const { access_token: token, user } = await request(null, "auth/login", { body: { identifier, password } });
    assert(token && user.role === (student ? "student" : role));
    if (student) assert.equal(user.student_id, role);
    return { token, user };
  };
}

export async function studentExam(login, scenario) {
  const { token, user } = await login(scenario.number);
  const exams = await request(token, "exams");
  assert.equal(exams.length, 1);
  const [exam] = exams;
  assert.equal(exam.code, "DEMO-" + scenario.lab);
  assert.equal(exam.status, "active");
  assert.deepEqual(exam.skills.filter(s => s.enabled).map(s => s.skill_type).sort(), [...skills].sort());
  const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
  const result = type => "results/student/" + user.id + "/" + type + "?" + new URLSearchParams(scope);
  return { ...scenario, token, user, scope, result, release: "proctor/students/" + user.id + "/release" };
}
