import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path, { join } from "node:path";
import { request } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import express from "express";
import { host, id, localPort, runtime, backend } from "./environment.mjs";
import { buildClient } from "./client.mjs";
import { rehearsal, uploadForm } from "./rehearsal.mjs";
import { sample, skills } from "./workflow-api.mjs";
import { verifyStaff } from "./staff-journey.mjs";

const browserPaths = process.argv.includes("--chrome") ? [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
] : [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
];
const executable = browserPaths.find(file => existsSync(file));
assert(executable, "Install the selected browser to run this rehearsal.");
const web = express();
const site = new URL("http://" + host + ":" + (await localPort()) + "/");
const dir = join(runtime, "rehearsal-" + id);
if (!process.argv.includes("--staff")) await mkdir(dir, { recursive: true });
let failList = false;
let blockedSessionChecks = 0;
let interrupt = "";
async function until(read, matches, detail, timeoutMs = 50000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await read().catch(error => {
      if (error instanceof assert.AssertionError) throw error;
      return null;
    });
    if (matches(value)) return value;
    await delay(150);
  }
  assert.fail(detail);
}

async function withBrowser(password, fn) {
  const debugPort = await localPort();
  const debug = "http://127.0.0.1:" + debugPort;
  const profile = await mkdtemp(join(tmpdir(), "saras-dashboard-test-"));
  const browser = spawn(
    executable,
    [
      "--headless=new",
      "--disable-gpu",
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=" + debugPort + "",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" }
  );
  browser.on("error", () => {});
  let socket;
  try {
    const tabs = await until(
      async () => (await fetch(`${debug}/json/list`)).json(),
      result => result?.some(target => target.type === "page"),
      "Browser did not expose a local debugging page"
    );
    socket = new WebSocket(tabs.find(target => target.type === "page").webSocketDebuggerUrl);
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
        const timer = delay(30000, undefined, { ref: false }).then(() => {
          if (pending.delete(id)) reject(new Error(`Browser command timed out: ${method}`));
        });
        void timer;
        pending.set(id, ({ result, error }) => (error ? reject(new Error(error.message)) : resolve(result)));
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    const evaluate = async expression =>
      (await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result
        .value;
    async function signIn(identifier, expectedPath) {
      await command("Storage.clearDataForOrigin", { origin: site.origin, storageTypes: "all" });
      await command("Page.navigate", { url: site.href });
      await until(
        () => evaluate("!!document.querySelector('[name=identifier]')"),
        Boolean,
        `Missing sign-in form for ${identifier}`
      );
      await evaluate("document.querySelector('[name=identifier]').focus()");
      await command("Input.insertText", { text: identifier });
      await evaluate("document.querySelector('[name=password]').focus()");
      await command("Input.insertText", { text: password });
      await evaluate("document.querySelector('form').requestSubmit()");
      await until(
        () => evaluate("location.pathname"),
        path => path === expectedPath,
        `${identifier} did not reach ${expectedPath}`
      );
    }
    try {
      await fn({ command, evaluate, signIn });
    } catch (error) {
      console.error("Last rehearsal view", await evaluate(`({
        route: location.pathname, title: document.title,
        headings: [...document.querySelectorAll('h1,h2,[role=alert]')].map(x => x.textContent.slice(0,100)).slice(0,5),
        ready: document.readyState,
        requests: performance.getEntriesByType("resource").slice(-10).map(r => [new URL(r.name).pathname,r.responseStatus])
      })`).catch(() => "unavailable"));
      throw error;
    } finally {
      await Promise.race([command("Browser.close").catch(() => {}), delay(1500)]);
      await delay(900);
    }
  } finally {
    socket?.close();
    browser.kill();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}

async function confirmBaseline({ command, evaluate }, review) {
  const url = new URL("/proctor/review?id=" + review.id, site);
  const button = `Array.from(document.querySelectorAll("button")).find(
    b => b.textContent.trim() === "Confirm Baseline Criterion Scores"
  )`;
  const confirmed = () => evaluate("document.body.innerText.includes('Score Confirmed')");
  await command("Page.navigate", { url: url.href });
  await until(() => evaluate("!!" + button), Boolean, "Missing baseline button for " + review.skill_area);
  assert.equal(await confirmed(), false, "Provisional scores must not appear confirmed");
  await evaluate(button + ".click()");
  await until(confirmed, Boolean, "Baseline confirmation failed for " + review.skill_area);
  await command("Page.reload", { ignoreCache: true });
  const savedPoints = await until(
    () => evaluate(`performance.getEntriesByType("navigation")[0]?.type === "reload" &&
      document.body.innerText.includes("Score Confirmed") &&
      Array.from(document.querySelectorAll('main input[type=number]'), input => input.valueAsNumber)`),
    values => Array.isArray(values) && values.length === review.criterion_scores.length,
    "Missing saved marks after reload for " + review.skill_area
  );
  assert.deepEqual(savedPoints, review.criterion_scores.map(c => c.awarded_points));
  assert.equal(await evaluate("!!" + button), false);
}

function confirmation(review) {
  return {
    review_revision: review.review_revision,
    criteria_scores: review.criterion_scores.map(({ criterion_id, awarded_points }) => ({
      criterion_id,
      awarded_points,
    })),
    feedback: "The submitted work was checked against the approved practice rubric.",
    remark: "Confirmed each criterion against the synthetic answer key.",
  };
}

const staffOnly = process.argv.includes("--staff");
await rehearsal(
  { grading: !staffOnly },
  async ({ exams, password, client, worker, port: phpPort, proxy }) => {
    const api = client(0);
    web.use((req, res, next) => {
      if (req.headers.host !== site.host || (req.headers.origin && req.headers.origin !== site.origin)) {
        return res.sendStatus(403);
      }
      res.set(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'none'; object-src 'none'"
      );
      res.set("Cache-Control", "no-store");
      next();
    });
    web.use("/api", (req, res) => {
      if (req.path === "/auth/me" && blockedSessionChecks > 0) {
        blockedSessionChecks--;
        return res.sendStatus(503);
      }
      if (failList && req.path === "/submissions" && req.method === "GET") return res.sendStatus(503);
      const upload = req.method === "POST" && req.path === "/submissions";
      if (upload && interrupt === "before") {
        interrupt = "";
        return res.sendStatus(503);
      }
      const upstream = request(
        {
          host,
          port: phpPort,
          method: req.method,
          path: req.originalUrl,
          headers: { ...req.headers, "x-demo-proxy": proxy },
        },
        response => {
          if (upload && interrupt === "after" && response.statusCode === 201) {
            interrupt = "";
            response.resume();
            return res.sendStatus(502);
          }
          res.writeHead(response.statusCode, response.headers);
          response.pipe(res);
        }
      );
      upstream.on("error", () => {
        if (!res.headersSent) res.sendStatus(502);
        else res.destroy();
      });
      req.pipe(upstream);
    });

    await buildClient(web);
    const server = web.listen(Number(site.port), host);
    try {
      await once(server, "listening");
      await withBrowser(password, async ({ command, evaluate, signIn: signInStudent }) => {
        console.log("Isolated browser", (await command("Browser.getVersion")).product);
        await command("Page.enable");
        await command("Network.enable");
        await command("Network.setCacheDisabled", { cacheDisabled: true });
        await command("Emulation.setEmulatedMedia", {
          features: [{ name: "prefers-reduced-motion", value: "reduce" }],
        });
        async function resize(w) {
          await command("Emulation.setDeviceMetricsOverride", {
            width: w,
            height: w === 390 ? 844 : 900,
            deviceScaleFactor: 1,
            mobile: w < 768,
          });
          await delay(310);
        }
        await resize(1440);
        if (staffOnly) {
          await verifyStaff({
            api, password, exams, site, until, command, evaluate, resize, signIn: signInStudent,
            interruptSession: () => { blockedSessionChecks = 2; },
          });
          assert.equal(blockedSessionChecks, 0);
          return;
        }
        await signInStudent("2026-00001", "/student");
        const token = await evaluate("localStorage.getItem('saras_token')");
        assert(token);
        const exam = (await api("exams", token)).find(e => e.id === exams.A);
        const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
        const studentId = await evaluate("JSON.parse(localStorage.getItem('saras_user')).id");
        assert(studentId);
        const summaryRoute = "results/student/" + studentId + "/summary?" + new URLSearchParams(scope);
        console.log("New isolated dashboard exam", exam.code);
        const uploaded = [];
        const names = {
          word: "Word Processing",
          spreadsheet: "Spreadsheet",
          database: "Database",
          programming: "Programming",
        };
        const summary = () => api(summaryRoute, token);
        async function visible() {
          return evaluate(`(() => ({
        rows: Array.from(document.querySelectorAll("section[aria-labelledby=required-work-title] article")).map(el => ({
          skill: el.querySelector("h3").textContent,
          formats: el.querySelector("h3").parentElement.querySelector("span").textContent.trim(),
          file: el.children[1].lastElementChild.textContent.trim(),
          badge: el.children[2].children[1].textContent.trim(),
          points: el.children[2].querySelector("p")?.textContent,
          action: el.querySelector("a")?.innerText.trim(),
          href: el.querySelector("a")?.getAttribute("href"),
          links: el.querySelectorAll("a").length,
        })),
        progress: document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'),
        problem: document.querySelector('main [role=alert]')?.innerText,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      }))()`);
        }
        async function snapshot(name, states, released = false) {
          const backendSummary = await summary();
          assert.deepEqual(backendSummary.required_competencies.slice().sort(), [...skills].sort());
          assert.equal(backendSummary.is_released, released);
          const labels = {
            not_started: "Pending",
            queued: "Queued",
            provisional: "In Review",
            graded: released ? "Released" : "Awaiting Release",
          };
          for (const [index, skill] of skills.entries()) {
            const item = backendSummary.competencies.find(c => c.key === skill);
            assert.equal(item.status, states[index], skill + " state");
            assert.equal(item.score, released ? 20 : null);
          }
          await until(
            visible,
            r =>
              r?.rows?.length === 4 &&
              skills.every((s, i) => r.rows.find(row => row.skill === names[s])?.badge === labels[states[i]]),
            "Automatic update failed " + name,
            75000
          );
          for (const width of [1440, 390]) {
            await resize(width);
            const state = await visible();
            assert.equal(state.problem, undefined);
            assert.equal(state.rows.length, 4);
            assert.equal(state.overflow, false);
            assert.equal(Number(state.progress), uploaded.length * 25);
            for (const [index, skill] of skills.entries()) {
              const r = state.rows.find(row => row.skill === names[skill]);
              assert(r);
              const exists = index < uploaded.length;
              assert.equal(r.file, exists ? sample(skill, true).name : "No file submitted");
              assert.equal(r.badge, labels[states[index]], skill + " badge " + name);
              assert.equal(r.action, released ? "View result" : exists ? "Track" : "Upload");
              const allowed = exam.skills.find(s => s.skill_type === skill).allowed_extensions;
              assert.equal(r.formats, allowed.map(ext => "." + ext.toUpperCase()).join(" / "));
              assert.equal(r.links, 1);
              assert.equal(
                r.href,
                released
                  ? "/student/results?skill=" + skill
                  : exists
                    ? "/student/tracking?id=" + uploaded[index].id
                    : "/student/submit?skill=" + skill + "&exam_id=" + exam.id
              );
              assert.equal(r.points, released ? "20.0 pts / 20" : undefined);
            }
            const full = await evaluate("document.documentElement.scrollHeight");
            const screenshot = await command("Page.captureScreenshot", {
              format: "png",
              captureBeyondViewport: true,
              clip: { x: 0, y: 0, width, height: full, scale: 1 },
            });
            await writeFile(
              path.join(dir, name + "-" + width + ".png"),
              Buffer.from(screenshot.data, "base64")
            );
            console.log(name, width, state.progress + "%", state.rows.map(r => r.badge).join(" / "));
          }
          await resize(1440);
        }
        await snapshot(
          "empty",
          skills.map(() => "not_started")
        );

        await evaluate(
          'Array.from(document.querySelectorAll("main button")).find(b=>b.textContent.trim()==="Exam rules").click()'
        );
        const rules = await until(
          () => evaluate('document.querySelector("[role=dialog]")?.innerText'),
          v => v?.includes("Required file formats"),
          "Exam rules unavailable"
        );
        for (const row of (await visible()).rows) assert(rules.includes(row.formats));
        assert(!rules.includes(".ZIP"));
        await command("Input.dispatchKeyEvent", {
          type: "keyDown",
          key: "Escape",
          code: "Escape",
          windowsVirtualKeyCode: 27,
        });
        await command("Input.dispatchKeyEvent", {
          type: "keyUp",
          key: "Escape",
          code: "Escape",
          windowsVirtualKeyCode: 27,
        });
        await until(
          () => evaluate('!document.querySelector("[role=dialog]")'),
          Boolean,
          "Exam rules did not close"
        );
        const body = () => evaluate("document.querySelector('main')?.innerText");
        const go = route => command("Page.navigate", { url: new URL(route, site).href });
        const click = selector =>
          evaluate("document.querySelector(" + JSON.stringify(selector) + ")?.click()");
        await click("article a[href*='skill=word']");
        await until(
          () => evaluate('!!document.querySelector("input[type=file]:enabled")'),
          Boolean,
          "Upload controls unavailable"
        );
        const file = join(backend, "tests/Fixtures/Evaluation", sample("word", true).name);
        const { root } = await command("DOM.getDocument");
        const { nodeId } = await command("DOM.querySelector", {
          nodeId: root.nodeId,
          selector: "input[type=file]",
        });
        await command("DOM.setFileInputFiles", { nodeId, files: [file] });
        await click("main input[type=checkbox]");
        await until(
          () =>
            evaluate(
              'Array.from(document.querySelectorAll("main button")).some(b=>b.textContent.includes("Submit Word")&&!b.disabled)'
            ),
          Boolean,
          "File must be eligible for submission"
        );
        await evaluate(
          'Array.from(document.querySelectorAll("main button")).find(b=>b.textContent.includes("Submit Word")).click()'
        );
        await until(
          () => evaluate('!!document.querySelector(".saras-upload-button")'),
          Boolean,
          "Missing upload confirmation"
        );
        interrupt = "before";
        await click(".saras-upload-button");
        await until(
          () => evaluate('document.querySelector(".saras-upload-button")?.innerText'),
          v => v?.includes("Try upload again"),
          "Missing retry"
        );
        assert.equal(interrupt, "");
        assert.equal((await api("submissions", token)).length, 0);
        interrupt = "after";
        await click(".saras-upload-button");
        await until(
          body,
          v => v?.includes("Grading Pipeline") && v.includes(sample("word", true).name),
          "Saved file not recovered"
        );
        assert.equal(interrupt, "");
        const saved = await api("submissions", token);
        assert.equal(saved.length, 1);
        const [word] = saved;
        uploaded.push(word);
        assert.equal(await evaluate("location.search"), "?id=" + word.id);
        await go("/student/submit?skill=word&exam_id=" + exam.id);
        await until(body, v => v?.includes("Track submission"), "Existing work must link to tracking");
        assert.equal(await evaluate("!!document.querySelector('input[type=file]')"), false);
        const session = await evaluate("sessionStorage.getItem('saras_assessment_session_token')");
        assert(session);
        console.log("Retry after interruption, recovery of lost receipt, and submitted tab verified.");
        await go("/student");
        const states = () => skills.map((_, i) => (i < uploaded.length ? "queued" : "not_started"));
        await snapshot("upload-1", states());
        for (const skill of skills.slice(1)) {
          const record = await api("submissions", token, uploadForm(exam.id, skill), 201, session);
          assert.equal(record.status, "queued");
          uploaded.push(record);
          await snapshot("upload-" + uploaded.length, states());
        }
        await api("assessment-sessions/complete", token, {}, 200, session);
        failList = true;
        await evaluate(
          "Array.from(document.querySelectorAll('main button')).find(b=>b.textContent.trim()==='Refresh').click()"
        );
        await until(visible, r => !!r?.problem, "Missing error on failed list", 30000);
        const failed = await visible();
        assert.equal(failed.rows.length, 0);
        assert.equal(failed.progress, undefined);
        console.log("Unavailable list shows retry with no misleading statuses.");
        failList = false;
        await evaluate(
          "Array.from(document.querySelectorAll('main button')).find(b=>b.textContent.trim()==='Try again').click()"
        );
        await until(visible, r => r?.rows.length === 4 && r.progress === "100", "Retry recovery", 60000);
        const gradingStarted = performance.now();
        worker();
        const marks = review => review.criterion_scores.map(c => [c.criterion_code, c.awarded_points]);
        const reviews = [];
        let proctor;
        await withBrowser(password, async reviewer => {
          await reviewer.signIn("proctor@saras.example.test", "/proctor");
          proctor = await reviewer.evaluate("localStorage.getItem('saras_token')");
          assert(proctor);
          for (const record of uploaded) {
            await until(
              async () => {
                const r = await api("proctor/submissions/" + record.id + "/review", proctor);
                if (["queued", "checking", "checked", "ai_grading"].includes(r.status)) {
                  await delay(4500);
                  return false;
                }
                assert.equal(r.status, "provisional");
                assert.equal(r.final_score.awarded_points, 20);
                assert.equal(r.ai_assessment?.status, "completed");
                console.log(
                  "Local grade",
                  r.skill_area,
                  r.final_score.awarded_points,
                  "after",
                  Math.round((performance.now() - gradingStarted) / 1000),
                  "seconds since worker start"
                );
                reviews.push(r);
                return true;
              },
              Boolean,
              "Grading did not finish",
              420000
            );
          }
          await snapshot(
            "review",
            skills.map(() => "provisional")
          );
          for (const [i, r] of reviews.entries()) {
            await confirmBaseline(reviewer, r);
            const saved = await api("proctor/submissions/" + r.id + "/review", proctor);
            assert.equal(saved.status, "graded");
            assert.equal(saved.final_score.status, "confirmed");
            assert(saved.final_score.confirmed_at);
            assert(!saved.final_score.is_released);
            assert.notEqual(saved.review_revision, r.review_revision);
            assert.equal(saved.final_score.final_score, r.final_score.awarded_points);
            assert.deepEqual(marks(saved), marks(r));
            console.log("Confirmed and reopened", r.skill_area, marks(saved).length, "criteria");
            await api("submissions/" + r.id + "/confirm-score", proctor, confirmation(r), 409);
            await api("submissions/" + r.id + "/export-pdf", token, undefined, 403);
            if (i === 1 || i === 3)
              await snapshot(
                "confirmed-" + (i + 1),
                skills.map((_, idx) => (idx <= i ? "graded" : "provisional"))
              );
          }
        });

        const pdf = summaryRoute.replace("/summary?", "/pdf?");
        await api(pdf, token, undefined, 403);
        await click("article a[href$='?id=" + word.id + "']");
        await until(
          body,
          v => v?.includes("Grading Pipeline") && v.includes("Awaiting Release"),
          "Confirmed tracking not visible"
        );
        assert(!(await body()).includes("Official Score"));
        const preview = await api(summaryRoute, proctor);
        assert(preview.release_revision);
        const release = await api("proctor/students/" + studentId + "/release", proctor, {
          ...scope, confirm_release: true, release_revision: preview.release_revision,
        });
        assert.equal(release.released_count, 4);
        await until(
          body,
          v => v?.includes("Official Score") && v.includes("Released"),
          "Tracking stopped before release"
        );
        await api(pdf, token);
        for (const r of reviews) {
          await api("submissions/" + r.id + "/export-pdf", token);
          const fresh = await api("proctor/submissions/" + r.id + "/review", proctor);
          await api("submissions/" + r.id + "/confirm-score", proctor, confirmation(fresh), 409);
        }
        await go("/student");
        await snapshot(
          "released",
          skills.map(() => "graded"),
          true
        );
        console.log("Automatic tracking through release, five PDFs and released score locks verified.");
        console.log("Screenshots", dir);
      });
    } finally {
      server.closeAllConnections();
      server.close();
    }
  }
);
