import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, openSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { createInterface } from "node:readline";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import express from "express";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import {
  backend, digest, environment, host, id, localPort, model, preflight, root, runtime,
  secret, site, stopDatabases, storage, system,
} from "./environment.mjs";
import { copySamples, submitSample, uploads } from "./sample.mjs";

const access = path.join(runtime, "accounts.txt");
const control = path.join(runtime, "stop-token");
const stopToken = secret();
const children = new Set();
const state = { status: "Starting", checks: [] };
const web = express();
let server, phpPort, phpEnv, log, stopping = false;

async function shutdown(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  console.log("Stopping this demo and discarding its temporary databases.");
  server?.close();
  server?.closeAllConnections();
  const exits = [...children].map(child => {
    const done = once(child, "exit").catch(() => {});
    child.kill();
    return done;
  });
  await Promise.all(exits);
  stopDatabases();
  if (!code && path.basename(storage) === "demo-" + id) {
    rmSync(storage, { recursive: true, force: true, maxRetries: 3 });
  }
  if (existsSync(control) && readFileSync(control, "utf8") === stopToken) {
    for (const file of [access, control]) rmSync(file, { force: true });
  }
  console.log("Demo stopped.");
}

function start(file, args, env, persistent = true) {
  if (stopping) throw Error("Demo shutdown in progress.");
  const child = spawn(file, args, {
    cwd: backend, windowsHide: true, env, stdio: ["ignore", persistent ? log : "pipe", log],
  });
  children.add(child);
  child.on("error", error => {
    children.delete(child);
    console.error(error.message);
    void shutdown(1);
  });
  child.once("exit", code => {
    children.delete(child);
    if (persistent && !stopping) {
      console.error(file + " exited (" + code + "). Check " + runtime);
      void shutdown(1);
    }
  });
  return child;
}

const php = ["-d", "variables_order=EGPCS", "-d", "display_errors=stderr", "-d", "log_errors=1"];
const entry = path.join(backend, "tests/Demo/entry.php");

async function waitFor(check, label) {
  for (let i = 0; i < 80 && !stopping; i++) {
    if (await check()) return;
    await delay(500);
  }
  throw Error(label + " did not start. Check " + runtime);
}

async function buildClient() {
  const dir = path.join(storage, "public");
  await build({
    configFile: false, root: path.join(root, "client"), envDir: storage, envPrefix: "SARAS_DEMO_PUBLIC_",
    logLevel: "error",
    plugins: [react(), tailwindcss(), {
      name: "demo-offline",
      transformIndexHtml(html) {
        return html.replace(/<link\b[^>]*https:\/\/fonts\.[^>]*>/g, "").replace("<title>SARAS", "<title>SARAS Demo");
      },
    }],
    resolve: { alias: {
      "@": path.join(root, "client/src"), "@shared": path.join(root, "shared"),
      "@assets": path.join(root, "attached_assets"),
    } },
    build: { outDir: dir, emptyOutDir: false },
  });
  web.use(express.static(dir));
  web.get("*", (_req, res) => res.sendFile(path.join(dir, "index.html")));
}

function installRoutes() {
  web.use((req, res, next) => {
    if (req.headers.host !== new URL(site).host || (req.headers.origin && req.headers.origin !== site)) {
      return res.sendStatus(403);
    }
    res.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'none'; object-src 'none'");
    res.set("Cache-Control", "no-store");
    next();
  });
  web.get("/__demo", (_req, res) => res.json(state));
  web.post("/__demo/stop", (req, res) => {
    if (req.headers["x-stop-demo"] !== stopToken) return res.sendStatus(403);
    res.send("Stopping demo");
    void shutdown(0);
  });
  web.use("/api", (req, res) => {
    if (!phpPort) return res.sendStatus(503);
    const upstream = request({
      host, port: phpPort, method: req.method, path: req.originalUrl,
      headers: { ...req.headers, "x-demo-proxy": phpEnv.SARAS_DEMO_PROXY },
    }, response => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on("error", () => {
      if (!res.headersSent) res.sendStatus(502);
      else res.destroy();
    });
    req.pipe(upstream);
  });
}

async function launch() {
  installRoutes();
  server = web.listen(43100, host);
  try {
    await once(server, "listening");
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    throw Error(site + " is in use. If SARAS Demo is running, see " + access);
  }
  process.on("SIGINT", () => void shutdown(0));
  process.on("SIGTERM", () => void shutdown(0));
  mkdirSync(runtime, { recursive: true });
  writeFileSync(control, stopToken, { mode: 0o600 });
  log = openSync(path.join(runtime, "services.log"), "w");
  console.log("Checking local Docker images, PHP and Python. Docker Desktop must be running.");
  const python = preflight();
  const ollamaHost = host + ":" + await localPort();
  const ollama = "http://" + ollamaHost;
  start("ollama", ["serve"], {
    ...system, OLLAMA_HOST: ollamaHost, OLLAMA_NO_CLOUD: "1", OLLAMA_NOPRUNE: "1",
    OLLAMA_NUM_PARALLEL: "1", OLLAMA_MAX_LOADED_MODELS: "1",
    ...(process.env.OLLAMA_MODELS && { OLLAMA_MODELS: process.env.OLLAMA_MODELS }),
  });
  console.log("Starting temporary MySQL servers for the app and SQL grading...");
  phpEnv = environment(python, ollama);
  const password = "Demo-" + secret().slice(0, 12);
  const seed = start("php", [...php, entry, "seed"], { ...phpEnv, SARAS_DEMO_PASSWORD: password }, false);
  let output = "";
  seed.stdout.on("data", chunk => output += chunk);
  const seeded = once(seed, "close");
  await waitFor(async () => {
    const response = await fetch(ollama + "/api/tags").catch(() => null);
    if (!response?.ok) return false;
    const models = (await response.json()).models;
    if (!models.some(m => m.name === model && m.digest === digest && m.details.quantization_level === "Q4_K_M")) {
      throw Error("The pinned local qwen3:8b Q4_K_M model is missing. No models were downloaded.");
    }
    return true;
  }, "Ollama");
  console.log("Building the demo client and preparing two exams...");
  await buildClient();
  const [code] = await seeded;
  if (code || !output.trim().startsWith("{")) throw Error("Demo seed failed. " + output.slice(-700));
  const exams = JSON.parse(output);
  if (stopping) return;
  copySamples();
  phpPort = await localPort();
  start("php", [...php, "-d", "upload_max_filesize=20M", "-d", "post_max_size=24M",
    "-S", host + ":" + phpPort, "-t", path.join(storage, "empty"), entry], phpEnv);
  await waitFor(async () => {
    const res = await fetch(site + "/api/health", { headers: { Accept: "application/json" } });
    return res.ok && (await res.json()).service === "SARAS API";
  }, "SARAS API");
  await submitSample(exams.A, password);
  start("php", [...php, entry, "worker"], phpEnv);
  state.status = "Grading samples";
  writeFileSync(access, [
    "SARAS Demo  " + site,
    "Shared demo password  " + password, "",
    "Exam A  2026-00001 or 2026-00002  |  proctor@saras.example.test",
    "Exam B  2026-00003 or 2026-00004  |  faculty@saras.example.test",
    "Oversight  dean@saras.example.test or program_chair@saras.example.test",
    "Administration  edp@saras.example.test or admin@saras.example.test",
    "Exam A grading sample  2026-00005", "",
    "Upload files from " + uploads,
    "Check the four grades at " + site + "/__demo",
    "Run npm run demo:stop to discard this session.",
  ].join("\n"), { mode: 0o600 });
  console.log("Open " + site + "\nSign-ins and sample files are listed in " + access);
  if (process.stdout.isTTY) console.log("Student 2026-00001   Password " + password);
  console.log("Grading four samples in the background. Stop with npm run demo:stop.");
  const verify = start("php", [...php, entry, "verify"], phpEnv, false);
  const completed = once(verify, "close");
  for await (const line of createInterface({ input: verify.stdout })) {
    const result = JSON.parse(line);
    state.checks.push(result);
    console.log(result.skill, result.points + "/" + result.maximum, result.ai, result.ok ? "PASS" : "CHECK");
  }
  const [result] = await completed;
  if (stopping) return;
  state.status = !result && state.checks.length === 4 ? "All four grading checks passed" : "Grading needs attention";
  console.log(state.status + ". See " + site + "/__demo");
}

async function stop() {
  if (!existsSync(control)) {
    console.log("No demo is running from this checkout.");
    return;
  }
  const token = readFileSync(control, "utf8");
  const response = await fetch(site + "/__demo/stop", { method: "POST", headers: { "x-stop-demo": token } });
  if (!response.ok) throw Error("The running demo did not recognize this session.");
  for (let i = 0; i < 120 && existsSync(control); i++) {
    if (readFileSync(control, "utf8") !== token) break;
    await delay(500);
  }
  if (existsSync(control) && readFileSync(control, "utf8") === token) {
    throw Error("The demo has not finished stopping. Check the launcher output.");
  }
  console.log("Demo stopped.");
}

try {
  if (process.argv.includes("--stop")) await stop();
  else await launch();
} catch (error) {
  if (!stopping) {
    console.error(error.message);
    if (server?.listening) {
      console.error("See " + path.join(runtime, "services.log") + " and " + storage);
      await shutdown(1);
    } else process.exitCode = 1;
  }
}
