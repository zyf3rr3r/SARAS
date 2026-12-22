import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build as bundle } from "esbuild";
import { build } from "vite";
import { root, secret, system } from "./environment.mjs";
import { tmpdir } from "node:os";

const scratch = mkdtempSync(join(tmpdir(), "saras-preflight-"));
const options = { cwd: root, env: system, encoding: "utf8", windowsHide: true };
try {
  const env = join(scratch, "compose.env");
  writeFileSync(env, "", { flag: "wx" });
  const config = JSON.parse(
    execFileSync(
      "docker",
      ["compose", "--env-file", env, "-f", join(root, "docker-compose.yml"), "config", "--format", "json"],
      { ...options, env: { ...system, APP_KEY: secret(), JWT_SECRET: secret() } }
    )
  );
  const services = config.services;
  for (const service of [services.backend, services["queue-worker"]]) {
    const settings = service.environment;
    assert.equal(settings.APP_ENV, "production");
    assert.equal(settings.QUEUE_CONNECTION, "redis");
    assert.equal(settings.DB_HOST, "mysql");
    assert.equal(settings.EVAL_DB_HOST, "mysql-eval");
  }
  console.log("Compose configuration rendered with disposable inputs. No services started.");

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
  assert.match(index, /<title>SARAS<\/title>/);
  assert.doesNotMatch(index, /__manus__\/debug-collector|SARAS Demo/);
  const script = index.match(/<script[^>]+src="(\/assets\/[a-zA-Z0-9_-]+\.js)"/)?.[1];
  assert(script, "Missing production entry script.");
  const bytes = readFileSync(join(output, script)).length;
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
