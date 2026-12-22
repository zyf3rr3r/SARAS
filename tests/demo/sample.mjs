import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { backend, runtime, site } from "./environment.mjs";

const fixtures = path.join(backend, "tests/Fixtures/Evaluation");
export const uploads = path.join(runtime, "uploads");
const files = {
  word: "SARAS_Test07_Complete.docx",
  spreadsheet: "SARAS_Spreadsheet_Test01_Correct.xlsx",
  database: "SARAS_SQL_Test01_Correct.sql",
  programming: "SARAS_Programming_01_Correct.py",
};

export function copySamples() {
  const correct = [...Object.values(files), "SARAS_Programming_01_Correct.java", "SARAS_Programming_01_Correct.c"];
  for (const source of correct) {
    const other = source === files.word ? "SARAS_Test05_Word_Processing_Sample.docx" : source.replace("Correct", "Buggy");
    for (const [folder, name] of [["complete", source], ["practice", other]]) {
      const dir = path.join(uploads, folder);
      mkdirSync(dir, { recursive: true });
      copyFileSync(path.join(fixtures, name), path.join(dir, name));
    }
  }
}

async function post(route, body, headers = {}) {
  const form = body instanceof FormData;
  const res = await fetch(site + "/api/" + route, {
    method: "POST", headers: {
      Accept: "application/json", ...(!form && { "Content-Type": "application/json" }), ...headers,
    },
    body: form ? body : JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw Error(route + " returned " + res.status + " " + (await res.text()).slice(0, 300));
  return res.json();
}

export async function submitSample(exam_id, password) {
  const roles = ["edp", "admin", "proctor", "faculty", "dean", "program_chair", "student"];
  let auth;
  for (const role of roles) {
    const identifier = role === "student" ? "2026-00005" : role + "@saras.example.test";
    const { user, access_token } = await post("auth/login", { identifier, password });
    if (user.role !== role || !access_token) throw Error("Unexpected login for " + role);
    auth = { Authorization: "Bearer " + access_token };
  }
  console.log("All seven role logins passed.");
  const { session } = await post("assessment-sessions/start", { exam_id }, auth);
  const sessionHeaders = { ...auth, "X-Assessment-Session-Token": session.session_token };
  for (const [skill, name] of Object.entries(files)) {
    const body = new FormData();
    body.set("exam_id", String(exam_id));
    body.set("skill_area", skill);
    body.set("file", new Blob([readFileSync(path.join(fixtures, name))]), name);
    const result = await post("submissions", body, sessionHeaders);
    if (!result.id || result.status === "grading_failed") throw Error("Could not queue " + skill);
  }
  await post("assessment-sessions/complete", {}, sessionHeaders);
}
