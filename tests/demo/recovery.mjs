import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { backend, id, recoveryPair, root, storage, system } from "./environment.mjs";
import { rehearsal } from "./rehearsal.mjs";
import { pairedUploads } from "./paired-uploads.mjs";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const folder = path.join(storage, "recovery");
const archiveScript = path.join(root, "scripts/ops/backup-saras.ps1");

function backup(...options) {
  const result = execFileSync("pwsh", ["-NoProfile", "-NonInteractive", "-File", archiveScript, ...options], {
    env: system, encoding: "utf8", stdio: "pipe", windowsHide: true, timeout: 60000,
  });
  return JSON.parse(result);
}

await rehearsal({}, async context => {
  const { env } = context;
  const students = await pairedUploads(context);
  execFileSync("php", ["-d", "variables_order=EGPCS", "tests/Demo/entry.php", "recovery-scores"], {
    cwd: backend, env, timeout: 240000, windowsHide: true,
  });
  const { source, target } = recoveryPair(env);
  assert.notEqual(source, target);
  function mysql(container, program, options, input) {
    assert([source, target].includes(container) && (!input || container === target));
    return execFileSync("docker", [
      "exec", "-i", "--env", "MYSQL_PWD", container, program,
      "--protocol=tcp", "--host=127.0.0.1", "--user=" + env.DB_USERNAME, ...options, env.DB_DATABASE,
    ], {
      env: { ...system, MYSQL_PWD: env.DB_PASSWORD }, input, stdio: "pipe", windowsHide: true,
      timeout: 60000, maxBuffer: 32 * 1024 * 1024,
    });
  }
  const query = (db, sql) => mysql(db, "mysql", ["-N", "-B", "-e", sql]).toString().trim();
  const dump = db => mysql(db, "mysqldump", [
    "--no-tablespaces", "--single-transaction", "--hex-blob", "--skip-comments",
    "--set-gtid-purged=OFF", "--order-by-primary", "--skip-add-drop-table", "--triggers",
  ]);
  assert.equal(query(source, "SELECT @@hostname"), "saras-demo-" + id + "-app");
  for (let attempt = 0; ; attempt++) {
    try {
      assert.equal(query(target, "SELECT @@hostname"), "saras-demo-" + id + "-restore");
      break;
    } catch (error) {
      if (attempt >= 75 || error instanceof assert.AssertionError) throw error;
      await delay(1000);
    }
  }
  assert.equal(query(target, "SHOW TABLES"), "");
  const privateRoot = path.join(storage, "app/private");
  const dumpFile = path.join(folder, "snapshot.sql");
  const recovered = path.join(folder, "recovered");
  mkdirSync(folder);
  const start = performance.now();
  const snapshot = dump(source);
  writeFileSync(dumpFile, snapshot, { flag: "wx" });
  const args = ["-DatabaseDump", dumpFile, "-SubmissionRoot", privateRoot, "-OutputDir", folder];
  const archive = backup(...args);
  assert.equal(archive.Files, 9);
  assert.equal(archive.SHA256.toLowerCase(), hash(readFileSync(archive.Archive)));
  const packed = performance.now();
  const restore = (dest, digest) => backup("-RestoreArchive", archive.Archive, "-ExpectedSHA256", digest, "-Destination", dest);
  assert.throws(() => restore(recovered, "0".repeat(64)), /digest does not match/);
  assert(!existsSync(recovered));
  assert.throws(() => restore(privateRoot, archive.SHA256), /new destination/);
  const restoring = performance.now();
  assert.equal(restore(recovered, archive.SHA256).Files, archive.Files);
  const restored = readFileSync(path.join(recovered, "database.sql"));
  assert.equal(hash(restored), hash(snapshot));
  assert.equal(query(target, "SHOW TABLES"), "");
  mysql(target, "mysql", ["--binary-mode=1"], restored);
  assert.equal(query(target, "SELECT COUNT(*) FROM submissions"), "8");
  assert.equal(query(target, "SELECT COUNT(*) FROM submission_criterion_scores"), "36");
  assert.equal(query(target, "SELECT COUNT(*) FROM final_scores"), "8");
  const records = query(target, "SELECT file_path, file_hash_sha256 FROM submission_files ORDER BY id").split("\n");
  assert.equal(records.length, 8);
  const files = students.flatMap(student => student.uploads.map(file => file.files[0].file_hash_sha256));
  assert.equal(new Set(files).size, 8);
  const tree = path.join(recovered, "private");
  for (const record of records) {
    const [name, expected] = record.split("\t");
    const filename = path.resolve(tree, name);
    assert(filename.startsWith(tree + path.sep));
    assert.equal(hash(readFileSync(filename)), expected);
    assert(files.includes(expected));
  }
  // MySQL can make an inherited character set explicit when replaying a COLLATE clause.
  const columns = "SELECT TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, " +
    "COLUMN_DEFAULT, CHARACTER_SET_NAME, COLLATION_NAME, EXTRA FROM information_schema.COLUMNS " +
    "WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, ORDINAL_POSITION";
  assert.equal(hash(query(target, columns)), hash(query(source, columns)), "Restored column metadata differs");
  const logical = bytes => {
    const sql = bytes.toString();
    assert(Buffer.from(sql).equals(bytes));
    return sql.replace(/^(  `[^`]+` [^\n]*?) CHARACTER SET utf8mb4 COLLATE utf8mb4_/gm, "$1 COLLATE utf8mb4_");
  };
  const second = dump(target);
  assert.equal(hash(logical(second)), hash(logical(snapshot)), "Restored logical dump differs from the source");
  assert.equal(hash(dump(source)), hash(snapshot), "Source changed during recovery");
  console.log("Verified matching SQL dumps, 8 submissions, 36 criterion marks, 8 totals and 8 file hashes.");
  console.log("Wrong digest and existing destination rejected. Pack ms:", Math.round(packed - start),
    "Restore and verify ms:", Math.round(performance.now() - restoring), "Run", id);
});
