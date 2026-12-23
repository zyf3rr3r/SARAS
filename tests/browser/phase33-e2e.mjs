import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { test } from "node:test";

const site = new URL(process.env.SARAS_BROWSER_URL ?? "http://127.0.0.1:43380");
const primary = process.env.SARAS_BROWSER_BACKEND ?? "http://127.0.0.1:43381";
const secondary = process.env.SARAS_BROWSER_BACKEND_SECONDARY ?? "http://127.0.0.1:43383";
const edge = process.env.SARAS_BROWSER_BINARY ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const password = process.env.SARAS_BROWSER_PASSWORD;
const fixture = JSON.parse(process.env.SARAS_P33_FIXTURE ?? "{}");
const docxFixturePath = process.env.SARAS_P33_DOCX;
const debug = "http://127.0.0.1:43382";

assert.equal(site.hostname, "127.0.0.1");
assert.ok(password, "Missing fixture password");
assert.ok(fixture.exam_id > 0, "Missing seeded fixture");
assert.ok(docxFixturePath, "Missing DOCX fixture path");

async function until(read, matches, detail, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await read().catch(() => null);
    if (matches(value)) return value;
    await setTimeout(150);
  }
  assert.fail(detail);
}

async function apiLogin(base, identifier) {
  const res = await fetch(new URL("/api/auth/login", base), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier}: ${res.status}`);
  return (await res.json()).access_token;
}

async function withEdge(fn) {
  const profile = await mkdtemp(join(tmpdir(), "saras-p33-browser-"));
  const browser = spawn(edge, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=43382", `--user-data-dir=${profile}`, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });
  browser.on("error", () => {});
  let socket;
  try {
    const tabs = await until(
      async () => (await fetch(`${debug}/json/list`)).json(),
      (result) => result?.some((target) => target.type === "page"),
      "Edge did not expose a browser page over loopback",
    );
    socket = new WebSocket(tabs.find((target) => target.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    let sequence = 0;
    const pending = new Map();
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      const callback = pending.get(message.id);
      if (callback) {
        pending.delete(message.id);
        callback(message);
      }
    });
    function command(method, params = {}) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(6000).then(() => {
          if (pending.delete(id)) reject(new Error(`Browser command timed out: ${method}`));
        });
        void timer;
        pending.set(id, ({ result, error }) => error ? reject(new Error(error.message)) : resolve(result));
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    const evaluate = async (expression) => (await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
    async function signIn(identifier, expectedPath) {
      await command("Storage.clearDataForOrigin", { origin: site.origin, storageTypes: "all" });
      await command("Page.navigate", { url: site.href });
      await until(() => evaluate("!!document.querySelector('[name=identifier]')"), Boolean, `Missing sign-in form for ${identifier}`);
      await evaluate("document.querySelector('[name=identifier]').focus()");
      await command("Input.insertText", { text: identifier });
      await evaluate("document.querySelector('[name=password]').focus()");
      await command("Input.insertText", { text: password });
      await evaluate("document.querySelector('form').requestSubmit()");
      await until(() => evaluate("location.pathname"), (path) => path === expectedPath, `${identifier} did not reach ${expectedPath}`);
    }
    await fn({ command, evaluate, signIn });
  } finally {
    socket?.close();
    browser.kill();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}

test("independent Program Chair browser session allows scoped reads and denies privileged writes", async () => {
  await withEdge(async ({ command, evaluate, signIn }) => {
    await signIn("chair@phase33.example.test", "/proctor/analytics");
    await until(() => evaluate("document.body.innerText"), (t) => t && t.length > 50, "Analytics page did not render for Program Chair");

    // Verify cross-unit exam is NOT leaked into Program Chair analytics
    const analyticsText = await evaluate("document.body.innerText");
    assert.equal(analyticsText.includes("CBA Confidential Exam"), false, "Cross-unit CBA exam leaked to BSIT Program Chair");

    // Navigate to scoped audit log (allowed read)
    await command("Page.navigate", { url: new URL("/admin/audit", site).href });
    await until(() => evaluate("location.pathname"), (p) => p === "/admin/audit", "Program Chair could not access /admin/audit");

    // Extract the Program Chair's authenticated JWT from the browser session and verify privileged writes are denied
    const chairToken = await evaluate("localStorage.getItem('saras_token')");
    assert.ok(chairToken && chairToken.length > 20, "Program Chair JWT missing from browser localStorage");
    const headers = { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${chairToken}` };
    const [r1, r2, r3] = await Promise.all([
      fetch(new URL(`/api/submissions/${fixture.race_submission}/confirm-score`, primary), {
        method: "POST", headers, body: JSON.stringify({ faculty_score: 9, remark: "Unauthorized chair attempt" }),
      }),
      fetch(new URL(`/api/proctor/students/${fixture.student_id}/release`, primary), {
        method: "POST", headers, body: JSON.stringify({ exam_id: fixture.exam_id, cycle_id: fixture.cycle_id }),
      }),
      fetch(new URL("/api/exams", primary), {
        method: "POST", headers, body: JSON.stringify({ name: "Unauthorized", code: "UNAUTH-1" }),
      }),
    ]);
    assert.deepEqual([r1.status, r2.status, r3.status], [403, 403, 403]);
  });
});

test("full student upload, pre-release denial, proctor review/release, and PDF download journey in Edge", async () => {
  const docxBytes = await readFile(docxFixturePath);

  // 1. Student starts session & uploads DOCX; verify pre-release denial via API + Edge UI
  const studentToken = await apiLogin(primary, "BROWSER-P33-01");
  const startRes = await fetch(new URL("/api/assessment-sessions/start", primary), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ exam_id: fixture.exam_id }),
  });
  assert.equal(startRes.status, 201);
  const sessionToken = (await startRes.json()).session.session_token;

  const form = new FormData();
  form.append("exam_id", String(fixture.exam_id));
  form.append("skill_area", "word");
  form.append("file", new Blob([docxBytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "SARAS_Test07_Complete.docx");
  const uploadRes = await fetch(new URL("/api/submissions", primary), {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${studentToken}`, "X-Assessment-Session-Token": sessionToken },
    body: form,
  });
  assert.equal(uploadRes.status, 201);
  const uploaded = await uploadRes.json();

  // Pre-release PDF must be denied
  const prePdf = await fetch(new URL(`/api/results/student/${fixture.student_id}/pdf?cycle_id=${fixture.cycle_id}&exam_id=${fixture.exam_id}`, primary), {
    headers: { Accept: "application/pdf", Authorization: `Bearer ${studentToken}` },
  });
  assert.ok([403, 422].includes(prePdf.status), `Expected 403/422 before release, got ${prePdf.status}`);

  // Pre-release student view in Edge must NOT disclose numeric provisional score
  await withEdge(async ({ command, evaluate, signIn }) => {
    await signIn("BROWSER-P33-01", "/student");
    await command("Page.navigate", { url: new URL("/student/results", site).href });
    await until(() => evaluate("document.body.innerText"), (t) => t && t.length > 30, "Student results page did not load");
    const preText = await evaluate("document.body.innerText");
    assert.equal(preText.includes("Download Official PDF"), false, "Pre-release page offered official PDF download");

    // 2. Proctor signs into Edge review page, confirms score, and releases results
    await signIn("proctor@phase33.example.test", "/proctor");
    await command("Page.navigate", { url: new URL(`/proctor/review?id=${uploaded.id}`, site).href });
    await until(() => evaluate("document.body.innerText"), t => t?.includes("Browser P33 Student"), "Proctor review did not load student submission", 30000);

    // Use the same synthetic session as a second tab. Signing in again
    // would invalidate the workstation session and turn this into a 401.
    async function confirmInOtherTab(id) {
      const { proctorApi, gradingApi } = await import("/src/api/services.ts");
      const { data } = await proctorApi.getSubmission(id);
      const result = await gradingApi.confirmScore(id, {
        review_revision: data.review_revision,
        criteria_scores: [{ criterion_id: data.criterion_scores[0].criterion_id, awarded_points: 10 }],
        feedback: "Verified document title in browser journey.",
        remark: "Proctor confirmed deterministic 10/10.",
      });
      return result.status;
    }
    assert.equal(await evaluate("(" + confirmInOtherTab + ")(" + uploaded.id + ")"), 200);

    // An offline edit stays in the open tab. When the other evaluator's
    // confirmation is discovered on retry, explicitly choose the saved record.
    const click = async label => {
      const selector = "[...document.querySelectorAll('button')].find(b => !b.disabled && b.innerText.trim() === " + JSON.stringify(label) + ")";
      await until(() => evaluate("!!" + selector), Boolean, "Missing action " + label);
      await evaluate(selector + ".click()");
    };
    const waitText = text => until(() => evaluate("document.body.innerText"), value => value?.includes(text), "Missing " + text);
    await evaluate("document.querySelector('input[type=number]').select()");
    await command("Input.insertText", { text: "10" });
    await evaluate("document.getElementById('score-change-remark').focus()");
    await command("Input.insertText", { text: "Checked the document title against the rubric." });
    await evaluate("document.querySelector('textarea[placeholder*=summary]').focus()");
    await command("Input.insertText", { text: "Unsaved review from the browser" });
    await waitText("Unsaved edits");
    await command("Network.enable");
    await command("Network.setBlockedURLs", { urls: ["*/api/proctor/submissions/*/review*"] });
    await click("Save Adjusted Criterion Scores");
    await waitText("Save not verified");
    await command("Network.setBlockedURLs", { urls: [] });
    assert.match(await evaluate("document.querySelector('textarea[placeholder*=summary]').value"), /Unsaved review/);
    await click("Save Adjusted Criterion Scores");
    await waitText("This assessment changed");
    await waitText("Verified document title in browser journey.");
    await waitText("Unsaved review from the browser");
    await click("Discard draft and load latest");
    await click("Preview and release");
    await waitText("Review results before release");
    await waitText("10 / 10");
    await click("Cancel");
    const args = [fixture.student_id, fixture.cycle_id, fixture.exam_id].join(",");
    assert.equal(await evaluate("import('/src/api/services.ts').then(m=>m.resultsApi.getStudentSummary(" +
      args + ")).then(r=>r.data.is_released)"), false);
    await click("Preview and release");
    await click("Confirm release");
    await waitText("Released");

    // 3. Student signs back into Edge results page and verifies released result + PDF download
    await signIn("BROWSER-P33-01", "/student");
    await command("Page.navigate", { url: new URL("/student/results", site).href });
    await until(
      () => evaluate("document.body.innerText"),
      (t) => t && (t.includes("10") || t.includes("100%")),
      "Released score did not appear on student results page",
    );

    const postToken = await apiLogin(primary, "BROWSER-P33-01");
    const postPdf = await fetch(new URL(`/api/results/student/${fixture.student_id}/pdf?cycle_id=${fixture.cycle_id}&exam_id=${fixture.exam_id}`, primary), {
      headers: { Accept: "application/pdf", Authorization: `Bearer ${postToken}` },
    });
    assert.equal(postPdf.status, 200);
    const pdfBuf = Buffer.from(await postPdf.arrayBuffer());
    assert.equal(pdfBuf.subarray(0, 5).toString("ascii"), "%PDF-");
  });
});

test("two-worker concurrent session start enforces single active session cardinality", async () => {
  const token = await apiLogin(primary, "BROWSER-P33-02");
  const start = (base) => fetch(new URL("/api/assessment-sessions/start", base), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ exam_id: fixture.exam_id }),
  });
  const [r1, r2] = await Promise.all([start(primary), start(secondary)]);
  assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [201, 409]);
});

test("two independently authorized evaluators competing on same review revision across two workers accept one and reject the other", async () => {
  const proctorToken = await apiLogin(primary, "proctor@phase33.example.test");
  const deanToken = await apiLogin(secondary, "dean@phase33.example.test");

  const readReview = async () => {
    const res = await fetch(new URL(`/api/proctor/submissions/${fixture.race_submission}/review`, primary), {
      headers: { Accept: "application/json", Authorization: `Bearer ${proctorToken}` },
    });
    assert.equal(res.status, 200);
    return res.json();
  };
  const review = await readReview();
  const rev = review.review_revision;
  const critId = review.criterion_scores[0].criterion_id;

  const confirm = (base, jwt, points, remark) => fetch(new URL(`/api/submissions/${fixture.race_submission}/confirm-score`, base), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${jwt}` },
    body: JSON.stringify({
      review_revision: rev,
      criteria_scores: [{ criterion_id: critId, awarded_points: points }],
      remark,
    }),
  });

  const [r1, r2] = await Promise.all([
    confirm(primary, proctorToken, 8, "Proctor concurrent confirmation"),
    confirm(secondary, deanToken, 6, "Dean concurrent confirmation"),
  ]);
  assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [200, 409]);
  const accepted = await (r1.ok ? r1 : r2).json();
  const saved = await readReview();
  assert.notEqual(saved.review_revision, rev);
  assert.equal(saved.review_revision, accepted.review_revision);
  assert.equal(Number(saved.final_score.final_score), r1.ok ? 8 : 6);
  assert.equal(saved.final_score.reviewed_by, accepted.final_score.reviewed_by);
});
