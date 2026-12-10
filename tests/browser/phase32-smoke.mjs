import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { test } from "node:test";

const site = new URL(process.env.SARAS_BROWSER_URL ?? "http://127.0.0.1:43280");
const edge = process.env.SARAS_BROWSER_BINARY ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const password = process.env.SARAS_BROWSER_PASSWORD;
const debug = "http://127.0.0.1:43282";
assert.equal(site.hostname, "127.0.0.1");
assert.ok(password, "Set the isolated fixture password");

async function until(read, matches, detail) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    const value = await read().catch(() => null);
    if (matches(value)) return value;
    await setTimeout(150);
  }
  assert.fail(detail);
}

test("four SARAS roles can sign in to their authorized surfaces in Edge", async () => {
  const profile = await mkdtemp(join(tmpdir(), "saras-browser-"));
  const browser = spawn(edge, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=43282", `--user-data-dir=${profile}`, "about:blank",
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
        const timeout = setTimeout(4000).then(() => {
          if (pending.delete(id)) reject(new Error(`Browser command timed out: ${method}`));
        });
        void timeout;
        pending.set(id, ({ result, error }) => error ? reject(new Error(error.message)) : resolve(result));
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    const evaluate = async (expression) => (await command("Runtime.evaluate", { expression, returnByValue: true })).result.value;
    for (const [role, destination] of [
      ["student", "/student"], ["proctor", "/proctor"], ["admin", "/admin"], ["dean", "/proctor/analytics"],
    ]) {
      await command("Storage.clearDataForOrigin", { origin: site.origin, storageTypes: "all" });
      await command("Page.navigate", { url: site.href });
      await until(() => evaluate("!!document.querySelector('[name=identifier]')"), Boolean, `Missing sign-in form for ${role}`);
      await evaluate("document.querySelector('[name=identifier]').focus()");
      await command("Input.insertText", { text: role === "student" ? "BROWSER-FIXTURE-32" : `${role}@phase32.example.test` });
      await evaluate("document.querySelector('[name=password]').focus()");
      await command("Input.insertText", { text: password });
      await evaluate("document.querySelector('form').requestSubmit()");
      await until(() => evaluate("location.pathname"), (path) => path === destination, `${role} did not reach ${destination}`);
      if (role === "proctor") {
        await command("Page.navigate", { url: new URL("/proctor/roster", site).href });
        await until(() => evaluate("document.body.innerText"), (text) => text?.includes("Browser Fixture Student"), "Assigned student did not appear in the roster");
        assert.equal(await evaluate("[...document.querySelectorAll('th')].some(th => th.innerText === 'Attendance')"), false);
      }
    }
  } finally {
    socket?.close();
    browser.kill();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
});

test("simultaneous password reset requests consume a shared database-cache token once", async () => {
  const token = process.env.SARAS_BROWSER_RESET_TOKEN;
  const primary = process.env.SARAS_BROWSER_BACKEND;
  const secondary = process.env.SARAS_BROWSER_BACKEND_SECONDARY;
  assert.match(token ?? "", /^[0-9a-f]{64}$/);
  for (const url of [primary, secondary]) assert.equal(new URL(url).hostname, "127.0.0.1");
  const reset = (url) => fetch(new URL("/api/auth/reset-password", url), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token, password, password_confirmation: password }),
  });
  const responses = await Promise.all([reset(primary), reset(secondary)]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 400]);
  assert.equal((await reset(primary)).status, 400);
});

test("simultaneous criterion edits accept one revision and reject the other", async () => {
  const primary = process.env.SARAS_BROWSER_BACKEND;
  const secondary = process.env.SARAS_BROWSER_BACKEND_SECONDARY;
  const submission = Number(process.env.SARAS_BROWSER_SUBMISSION);
  assert.ok(Number.isInteger(submission) && submission > 0);
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  const login = await fetch(new URL("/api/auth/login", primary), {
    method: "POST", headers,
    body: JSON.stringify({ identifier: "proctor@phase32.example.test", password }),
  });
  assert.equal(login.status, 200);
  headers.Authorization = `Bearer ${(await login.json()).access_token}`;
  const reviewUrl = `/api/proctor/submissions/${submission}/review`;
  const review = await fetch(new URL(reviewUrl, primary), { headers });
  assert.equal(review.status, 200);
  const record = await review.json();
  const confirm = (url, points) => fetch(new URL(`/api/submissions/${submission}/confirm-score`, url), {
    method: "POST", headers,
    body: JSON.stringify({
      review_revision: record.review_revision,
      criteria_scores: [{ criterion_id: record.criterion_scores[0].criterion_id, awarded_points: points }],
      remark: "Synthetic simultaneous review",
    }),
  });
  const results = await Promise.all([confirm(primary, 6), confirm(secondary, 7)]);
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);
  const accepted = await results.find((response) => response.status === 200).json();
  const final = await (await fetch(new URL(reviewUrl, primary), { headers })).json();
  assert.equal(final.final_score.final_score, accepted.final_score.final_score);
});
