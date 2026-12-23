import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { backend, digest, host, id, localPort, model, root, system } from "./environment.mjs";
import { rehearsal } from "./rehearsal.mjs";
import { pairedUploads } from "./paired-uploads.mjs";
import { summarize } from "./feedback-report.mjs";

const output = path.join(root, ".tmp_verify", "feedback", id);
mkdirSync(output, { recursive: true });
const modelPort = await localPort();
const address = host + ":" + modelPort;
const ollama = spawn("ollama", ["serve"], {
  env: { ...system, OLLAMA_HOST: address, OLLAMA_NO_CLOUD: "1", OLLAMA_NOPRUNE: "1",
    OLLAMA_NUM_PARALLEL: "1", OLLAMA_MAX_LOADED_MODELS: "1",
    ...(process.env.OLLAMA_MODELS && { OLLAMA_MODELS: process.env.OLLAMA_MODELS }) },
  stdio: "ignore", windowsHide: true,
});
const stopped = once(ollama, "close");
try {
  await once(ollama, "spawn");
  for (let i = 0; ; i++) {
    assert(i < 50 && ollama.exitCode === null, "Local Ollama failed to start.");
    const response = await fetch("http://" + address + "/api/tags", {
      redirect: "error", signal: AbortSignal.timeout(2500),
    }).catch(() => null);
    if (response?.ok) {
      assert((await response.json()).models.some(m =>
        m.name === model && m.digest === digest && m.details.quantization_level === "Q4_K_M"
      ), "Expected the pinned local model. No downloads attempted.");
      break;
    }
    await delay(400);
  }
  console.log("Feedback rehearsal", id);
  await rehearsal({ modelPort }, async context => {
    await pairedUploads(context);
    const proc = spawn("php", ["-d", "variables_order=EGPCS", "tests/Demo/entry.php", "feedback"], {
      cwd: backend, env: context.env, windowsHide: true, stdio: ["ignore", "pipe", "inherit"], timeout: 3600000,
    });
    const done = once(proc, "close");
    try {
      for await (const line of createInterface({ input: proc.stdout })) {
        const row = JSON.parse(line);
        appendFileSync(path.join(output, "attempts.jsonl"), line + "\n");
        console.log(row.skill, row.complete ? "complete" : "partial", row.pass, row.status, row.duration);
      }
      assert.equal((await done)[0], 0);
    } finally {
      if (proc.exitCode === null && !proc.signalCode) proc.kill();
      await done;
    }
    summarize(id);
  });
} finally {
  if (ollama.exitCode === null) ollama.kill();
  await stopped;
}
