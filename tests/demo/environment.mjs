import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";

export const root = path.resolve(import.meta.dirname, "../..");
export const backend = path.join(root, "server-backend");
export const host = "127.0.0.1";
export const secret = () => randomBytes(32).toString("hex");
export const id = secret().slice(0, 16);
export const storage = path.join(backend, "storage/framework/testing", "demo-" + id);
export const runtime = path.join(root, ".tmp_verify", "demo");
export const site = "http://127.0.0.1:43100";
export const model = "qwen3:8b";
export const digest = "500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41";

// Child processes get OS tools and user-local Docker/Ollama paths only.
export const system = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  /^(Path|SystemRoot|windir|PATHEXT|ComSpec|TEMP|TMP|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|ProgramData|ProgramFiles|ProgramFiles\(x86\)|CommonProgramFiles|SystemDrive|USERNAME|USERDOMAIN|HOMEDRIVE|HOMEPATH|DOCKER_CONTEXT|DOCKER_CONFIG|LANG|LC_ALL)$/i.test(name)
));

export async function localPort() {
  const server = createServer().listen(0, host);
  await once(server, "listening");
  const port = server.address().port;
  server.close();
  await once(server, "close");
  return port;
}

function run(file, args, env = system) {
  return execFileSync(file, args, { env, windowsHide: true, encoding: "utf8", timeout: 45000 }).trim();
}

export function preflight() {
  if (process.env.DOCKER_HOST) throw Error("Unset DOCKER_HOST and select a local Docker context.");
  const context = run("docker", ["context", "show"]);
  const endpoint = run("docker", ["context", "inspect", context, "--format", "{{.Endpoints.docker.Host}}"]);
  if (!endpoint.startsWith("npipe:////./pipe/") && !endpoint.startsWith("unix:///")) {
    throw Error("Select a local Docker engine.");
  }
  system.DOCKER_CONTEXT = context;
  run("docker", ["image", "inspect", "mysql:8.4", "saras-runner:latest", "--format", "{{.Id}}"]);
  run("php", ["-r", "exit(extension_loaded('pdo_mysql') && extension_loaded('zip') ? 0 : 1);"]);
  return run("python", ["-B", "-c", "import docx,sys; print(sys.executable)"]);
}

const prefix = "saras-demo-" + id;
const containers = [];
let network;
function mysql(purpose, env) {
  const name = prefix + "-" + purpose;
  const container = run("docker", [
    "run", "--detach", "--rm", "--pull=never", "--name", name, "--hostname", name,
    "--network", network, "--publish", "127.0.0.1::3306", "--tmpfs", "/var/lib/mysql:rw,size=512m",
    "--memory", "768m", "--pids-limit", "128", "--security-opt", "no-new-privileges:true",
    ...Object.keys(env).flatMap(key => ["--env", key]),
    "mysql:8.4", "--local-infile=0", "--secure-file-priv=", "--max-connections=50", "--max-execution-time=10000",
  ], { ...system, ...env });
  if (!/^[a-f0-9]{64}$/.test(container)) throw Error("Missing demo container ID.");
  containers.push(container);
  const binding = run("docker", ["port", container, "3306/tcp"]);
  const match = /^127\.0\.0\.1:(\d+)$/.exec(binding);
  if (!match) throw Error("Expected a localhost-only MySQL port.");
  return match[1];
}

export function environment(python, ollama) {
  for (const folder of ["logs", "framework/views", "framework/cache/data", "framework/sessions", "app/private", "empty"]) {
    mkdirSync(path.join(storage, folder), { recursive: true });
  }
  network = run("docker", ["network", "create", "--driver", "bridge", "--opt",
    "com.docker.network.bridge.enable_icc=false", prefix]);
  const db = { MYSQL_DATABASE: "saras_demo_" + id, MYSQL_USER: "demo_" + id, MYSQL_PASSWORD: secret() };
  const port = mysql("app", { ...db, MYSQL_ROOT_PASSWORD: secret(), MYSQL_ROOT_HOST: "localhost" });
  const password = secret();
  const sqlPort = mysql("sql", { MYSQL_ROOT_PASSWORD: password, MYSQL_ROOT_HOST: "%" });
  return {
    ...system, SARAS_DEMO_ID: id, SARAS_DEMO_PROXY: secret(), SARAS_PARSER_PYTHON: python,
    APP_ENV: "testing", APP_DEBUG: "false", APP_URL: site, FRONTEND_URL: site,
    APP_KEY: "base64:" + randomBytes(32).toString("base64"), JWT_SECRET: secret(),
    APP_CONFIG_CACHE: path.join(storage, "config.php"), APP_ROUTES_CACHE: path.join(storage, "routes.php"),
    APP_EVENTS_CACHE: path.join(storage, "events.php"), APP_SERVICES_CACHE: path.join(storage, "services.php"),
    APP_PACKAGES_CACHE: path.join(storage, "packages.php"), LARAVEL_STORAGE_PATH: storage,
    DB_CONNECTION: "mysql", DB_HOST: host, DB_PORT: port, DB_DATABASE: db.MYSQL_DATABASE,
    DB_USERNAME: db.MYSQL_USER, DB_PASSWORD: db.MYSQL_PASSWORD, DB_URL: "null",
    EVAL_DB_HOST: host, EVAL_DB_PORT: sqlPort, EVAL_DB_ROOT_USER: "root", EVAL_DB_ROOT_PASSWORD: password,
    LOG_CHANNEL: "single", CACHE_STORE: "file", QUEUE_CONNECTION: "database",
    FILESYSTEM_DISK: "local", BROADCAST_CONNECTION: "log", SESSION_DRIVER: "array", MAIL_MAILER: "array",
    OLLAMA_URL: ollama, OLLAMA_MODEL: model, OLLAMA_QUANTIZATION: "Q4_K_M",
    OLLAMA_MODEL_DIGEST: digest, OLLAMA_VERIFY_MODEL_METADATA: "true",
  };
}

export function stopDatabases() {
  const stop = args => {
    try {
      run("docker", args);
    } catch (error) {
      console.error("Check Docker cleanup for " + prefix, error.message);
      process.exitCode = 1;
    }
  };
  if (containers.length) stop(["stop", "--timeout", "10", ...containers]);
  if (network) stop(["network", "rm", network]);
}

// Expose only the immutable IDs from this run, never an operator-selected database.
export function recoveryPair(env) {
  if (!network || containers.length !== 2 || env.SARAS_DEMO_ID !== id ||
      env.DB_DATABASE !== "saras_demo_" + id || env.DB_USERNAME !== "demo_" + id) {
    throw Error("A fresh rehearsal environment is required.");
  }
  mysql("restore", {
    MYSQL_DATABASE: env.DB_DATABASE, MYSQL_USER: env.DB_USERNAME,
    MYSQL_PASSWORD: env.DB_PASSWORD, MYSQL_ROOT_PASSWORD: secret(), MYSQL_ROOT_HOST: "localhost",
  });
  return { source: containers[0], target: containers[2] };
}
