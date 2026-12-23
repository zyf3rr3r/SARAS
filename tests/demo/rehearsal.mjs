import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  backend,
  environment,
  host,
  localPort,
  preflight,
  runtime,
  secret,
  stopDatabases,
  storage,
} from "./environment.mjs";
import { demoLogin, sample } from "./workflow-api.mjs";

export function uploadForm(examId, skill, correct = true) {
  const { name, bytes } = sample(skill, correct);
  const body = new FormData();
  body.set("exam_id", String(examId));
  body.set("skill_area", skill);
  body.set("file", new Blob([bytes]), name);
  return body;
}

export async function rehearsal({ servers = 1, grading = false, modelPort, classSize }, run) {
  const python = preflight();
  let model = "http://127.0.0.1:1";
  if (modelPort !== undefined) {
    assert(Number.isInteger(modelPort) && modelPort > 1023 && modelPort <= 65535 && !grading);
    model = "http://" + host + ":" + modelPort;
  } else if (grading) {
    await demoLogin();
    const log = readFileSync(path.join(runtime, "services.log"), "utf8");
    const port = log.match(/Listening on 127\.0\.0\.1:(\d+) \(version /)?.[1];
    assert(port, "The isolated grading model must be running.");
    model = "http://" + host + ":" + port;
  }

  const children = [];
  const php = ["-d", "variables_order=EGPCS"];
  const entry = path.join(backend, "tests/Demo/entry.php");
  try {
    const env = environment(python, model);
    if (classSize !== undefined) {
      assert([10, 25, 40, 50, 100].includes(classSize) && !grading && modelPort === undefined);
      env.SARAS_LOAD_STUDENTS = String(classSize);
    }
    const options = { cwd: backend, env, windowsHide: true, stdio: "ignore" };
    const password = secret().slice(0, 20);
    const exams = JSON.parse(
      execFileSync("php", [...php, entry, "seed-accuracy"], {
        cwd: backend,
        windowsHide: true,
        encoding: "utf8",
        timeout: 150000,
        env: { ...env, SARAS_DEMO_PASSWORD: password },
      })
    );
    const ports = [];
    function worker() {
      assert(grading || classSize);
      const child = spawn("php", [...php, entry, "worker"], options);
      children.push(child);
      return child;
    }
    function client(index) {
      const port = ports[index % servers];
      assert(port);
      return async function api(route, token, body, expected = 200, session) {
        const form = body instanceof FormData;
        const response = await fetch("http://" + host + ":" + port + "/api/" + route, {
          method: body === undefined ? "GET" : "POST",
          headers: {
            "X-Demo-Proxy": env.SARAS_DEMO_PROXY,
            Accept: "application/json",
            ...(token && { Authorization: "Bearer " + token }),
            ...(session && { "X-Assessment-Session-Token": session }),
            ...(!form && { "Content-Type": "application/json" }),
          },
          body: form ? body : JSON.stringify(body),
          redirect: "error",
          signal: AbortSignal.timeout(60000),
        });
        if (classSize && response.status >= 500) {
          // Surface only an exception type and code, never bodies or credentials.
          const log = readFileSync(path.join(storage, "logs/laravel.log"), "utf8");
          const reason = [...log.matchAll(/testing\.ERROR: ([^"\r\n]{0,120})/g)].at(-1)?.[1] ?? "";
          const type = log.match(/exception":"\[object\] \(([\w\\]+)\(code: (-?\w+)/);
          console.error("Classroom server error", type?.[1], type?.[2],
            reason.match(/SQLSTATE\[\w+\]/)?.[0], reason.match(/\b(?:file_put_contents|fopen|unlink|rename|file_get_contents)\b/)?.[0]);
        }
        assert.equal(response.status, expected, route + " HTTP " + response.status);
        if (expected >= 400) {
          await response.body?.cancel();
          return;
        }
        if (route.includes("/pdf?") || route.endsWith("/export-pdf")) {
          assert.match(response.headers.get("content-type") ?? "", /^application\/pdf/i);
          const bytes = Buffer.from(await response.arrayBuffer());
          assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
          assert.match(bytes.subarray(-128).toString(), /%%EOF\s*$/);
          return bytes;
        }
        return response.json();
      };
    }

    for (let i = 0; i < servers; i++) {
      const port = await localPort();
      ports.push(port);
      children.push(
        spawn("php", [...php, "-S", host + ":" + port, "-t", path.join(storage, "empty"), entry], options)
      );
    }
    await Promise.all(
      ports.map(async (_, index) => {
        const api = client(index);
        for (let i = 0; i < 60; i++) {
          if (
            await api("health").then(
              r => r.status === "ok",
              () => false
            )
          )
            return;
          await delay(300);
        }
        throw Error("Rehearsal API did not start.");
      })
    );
    await run({ exams, password, client, worker, port: ports[0], proxy: env.SARAS_DEMO_PROXY, env });
  } finally {
    await Promise.all(
      children.map(async child => {
        if (child.exitCode != null || child.signalCode) return;
        const done = once(child, "exit");
        child.kill();
        await done;
      })
    );
    stopDatabases();
    assert.equal(path.dirname(storage), path.join(backend, "storage", "framework", "testing"));
    assert(/^demo-[a-f0-9]{16}$/.test(path.basename(storage)));
    rmSync(storage, { recursive: true, force: true, maxRetries: 3 });
  }
}
