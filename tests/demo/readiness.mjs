import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build as bundle } from "esbuild";
import { build } from "vite";
import { digest, model, root, secret, system } from "./environment.mjs";
import { tmpdir } from "node:os";

const scratch = mkdtempSync(join(tmpdir(), "saras-preflight-"));
const options = { cwd: root, env: system, encoding: "utf8", windowsHide: true };
try {
  const env = join(scratch, "compose.env");
  writeFileSync(env, "", { flag: "wx" });
  const required = ["APP_KEY", "JWT_SECRET", "REVERB_APP_SECRET", "DB_PASSWORD",
    "DB_ROOT_PASSWORD", "EVAL_DB_ROOT_PASSWORD", "JUDGE0_DB_PASSWORD"];
  const secrets = Object.fromEntries(required.map(key => [key, secret()]));
  function render(values) {
    return execFileSync("docker", [
      "compose", "--env-file", env, "-f", join(root, "docker-compose.yml"), "config", "--format", "json",
    ], { ...options, stdio: "pipe", env: { ...system, ...values } });
  }
  for (const key of required) {
    assert.throws(() => render({ ...secrets, [key]: "" }), e => e.stderr?.includes(key),
      "Compose must reject an empty " + key);
  }
  const config = JSON.parse(render(secrets));
  const services = config.services;
  for (const service of Object.values(services)) {
    for (const binding of service.ports ?? []) assert.equal(binding.host_ip, "127.0.0.1");
  }
  for (const service of [services.backend, services["queue-worker"], services.reverb]) {
    const settings = service.environment;
    for (const key of ["APP_KEY", "JWT_SECRET", "REVERB_APP_SECRET", "DB_PASSWORD"]) {
      assert(settings[key] === secrets[key], "Unexpected credential source for " + key);
    }
    assert.equal(settings.APP_DEBUG, "false");
    assert.equal(settings.DB_USERNAME, "saras_app");
    assert.equal(settings.REDIS_HOST, "redis");
  }
  for (const service of [services.backend, services["queue-worker"]]) {
    const settings = service.environment;
    assert.equal(settings.APP_ENV, "production");
    assert.equal(settings.QUEUE_CONNECTION, "redis");
    assert.equal(settings.DB_HOST, "mysql");
    assert.equal(settings.EVAL_DB_HOST, "mysql-eval");
    assert.equal(settings.EVAL_DB_ROOT_PASSWORD, secrets.EVAL_DB_ROOT_PASSWORD);
    assert.equal(settings.SARAS_ENABLE_EXPANDED_OVERSIGHT_AUTHORITY, "false");
    assert.equal(settings.OLLAMA_URL, "http://ollama:11434");
    assert.equal(settings.OLLAMA_MODEL, model);
    assert.equal(settings.OLLAMA_QUANTIZATION, "Q4_K_M");
    assert.equal(settings.OLLAMA_MODEL_DIGEST, digest);
    assert.equal(settings.OLLAMA_VERIFY_MODEL_METADATA, "true");
    assert.equal(settings.JUDGE0_URL, "http://judge0:2358");
    assert(Number(settings.REDIS_QUEUE_RETRY_AFTER) > 300);
    for (const net of ["eval-db-network", "judge-api-network"]) assert(net in service.networks);
    assert(!JSON.stringify(service.volumes).includes("docker.sock"));
  }
  assert.equal(services.ollama.environment.OLLAMA_NO_CLOUD, "1");
  assert.equal(services.mysql.environment.MYSQL_PASSWORD, secrets.DB_PASSWORD);
  assert.equal(services.mysql.environment.MYSQL_ROOT_PASSWORD, secrets.DB_ROOT_PASSWORD);
  assert.equal(services["mysql-eval"].environment.MYSQL_ROOT_PASSWORD, secrets.EVAL_DB_ROOT_PASSWORD);
  for (const name of ["judge0", "judge0-workers"]) {
    const { environment: settings, networks } = services[name];
    assert.equal(settings.REDIS_HOST, "judge0-redis");
    assert.equal(settings.POSTGRES_PASSWORD, secrets.JUDGE0_DB_PASSWORD);
    assert.equal(settings.ENABLE_NETWORK, "false");
    assert.equal(settings.ALLOW_ENABLE_NETWORK, "false");
    assert(!("saras-network" in networks));
  }
  for (const [network, members] of [
    ["eval-db-network", ["backend", "mysql-eval", "queue-worker"]],
    ["judge-runtime-network", ["judge0", "judge0-workers", "judge0-redis", "judge0-postgres"]],
  ]) {
    assert.equal(config.networks[network].internal, true);
    assert.deepEqual(Object.keys(services).filter(name => network in services[name].networks).sort(), members.sort());
  }
  console.log("Seven missing secrets rejected. Database, queue, model and Judge0 configuration passed.");
  console.log("Deployment on hold. Grading requires authorized staging. Judge0 still requires privileged host review.");

  for (const key of Object.keys(process.env)) {
    if (key.startsWith("VITE_")) delete process.env[key];
  }
  process.env.NODE_ENV = "production";
  process.env.VITE_API_URL = "/api";
  const output = join(scratch, "public");
  await build({
    configFile: join(root, "vite.config.ts"),
    mode: "production",
    envDir: scratch,
    build: { outDir: output, emptyOutDir: false },
  });
  const index = readFileSync(join(output, "index.html"), "utf8");
  assert.match(index, /<title>SARAS \| Skill-Based Automated Revalida Assessment System<\/title>/);
  assert.doesNotMatch(index, /__manus__\/debug-collector|SARAS Demo/);
  const script = index.match(/<script[^>]+src="(\/assets\/[a-zA-Z0-9_-]+\.js)"/)?.[1];
  assert(script, "Missing production entry script.");
  const bytes = readFileSync(join(output, script)).length;
  assert(!/modulepreload[^>]+(?:Analytics|Review|Roster)-/.test(index), "Sign-in preloads staff pages.");
  await bundle({
    entryPoints: [join(root, "server/index.ts")],
    platform: "node",
    packages: "external",
    bundle: true,
    format: "esm",
    outdir: scratch,
  });
  execFileSync(process.execPath, ["--check", join(scratch, "index.js")], options);
  console.log("Production client entry", bytes, "bytes. Node server bundle passed syntax check.");
  console.log("These checks cover build output and configuration. Deployment approval is separate.");
} finally {
  rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
}
