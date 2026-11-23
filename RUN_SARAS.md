# Running the SARAS Prototype

This project can be run as either the complete SARAS application or as a frontend-only UI preview.

## Option 1: Run the complete application with Docker (recommended)

### Requirements

- Docker Desktop with Docker Compose
- At least 8 GB of available RAM; more is helpful when Ollama is enabled
- Ports `80`, `3000`, `3306`, `6379`, `8000`, `11434`, and `2358` available

### First-time setup

Open PowerShell in the project root:

```powershell
cd "C:\Users\gabri\Downloads\SARAS PROTOTYPE"
```

Docker Compose reads `APP_KEY` and `JWT_SECRET` from a root-level `.env` file. If `server-backend\.env` already contains both values, copy those two lines into a new `.env` file in the project root.

For a fresh checkout, build the backend image and generate the values:

```powershell
docker compose build backend
docker compose run --rm --no-deps backend php artisan key:generate --show
docker compose run --rm --no-deps backend php artisan jwt:secret --show
```

Create `.env` in the project root and paste the generated values:

```dotenv
APP_KEY=base64:paste-the-generated-app-key-here
JWT_SECRET=paste-the-generated-jwt-secret-here
DB_PASSWORD=saras_secret
DB_ROOT_PASSWORD=root_secret
JUDGE0_DB_PASSWORD=judge0_secret
WEB_RUNNER_TOKEN=paste-a-long-random-secret-here
```

Start and build all services:

```powershell
docker compose up -d --build
```

For isolated Web Development PHP request tests, generate a token:

```powershell
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
```

Use that value for `WEB_RUNNER_TOKEN` in the root `.env`, then start the optional runner:

```powershell
docker compose --profile web-grading up -d --build
```

The runner has no published port and receives only submitted project files and approved test cases. It has a separate internal network, read-only root filesystem, limited memory and processes, and a temporary directory for each request test. It does not receive the application database credentials.

Initialize the database with the sample accounts and data:

```powershell
docker compose exec backend php artisan migrate:fresh --seed
```

For an existing SARAS database, apply new migrations without resetting its data:

```powershell
docker compose exec backend php artisan migrate --force
```

To enable every AI-grading route, download the models expected by the backend. This is optional for basic UI and account testing and can take significant time and disk space:

```powershell
docker compose exec ollama ollama pull llama3.1
docker compose exec ollama ollama pull qwen3
docker compose exec ollama ollama pull qwen2.5-coder
```

Open the application at [http://localhost](http://localhost). The frontend is also available directly at [http://localhost:3000](http://localhost:3000), and the API at [http://localhost:8000/api](http://localhost:8000/api).

### Web Development grading

The HTML, CSS, and JavaScript criteria inspect submitted source files. The PHP and database criteria also look for source evidence, but require proctor review unless the approved rubric includes PHP request tests. In **Rubric Configuration**, open **Rules & Tests** on a backend or database criterion, add a request test, and enter the submitted PHP file, request method, form fields, and expected response text. The runner executes that PHP file through CLI with simulated `$_GET`, `$_POST`, and request method values. A database test can load a submitted SQLite-compatible `.sql` schema and compare a `SELECT` result with an expected value. Student PHP can connect to that temporary database with `new PDO(getenv('SARAS_TEST_DSN'))`.

Each request test runs in a fresh temporary directory. The runner accepts up to 10 tests and 2 MB of project files per evaluation. If the runner is offline, the criterion stays unresolved for proctor adjudication; it is never recorded as a passed test. PHP request tests do not exercise JavaScript in a browser or MySQL-specific SQL syntax.

### Sample accounts

| Role | Sign-in identifier | Password |
| --- | --- | --- |
| Admin | `admin@smccnasipit.edu.ph` | `admin123` |
| Faculty | `rdelacruz@smccnasipit.edu.ph` | `faculty123` |
| Student | `2022-01438` | `student123` |

### Useful Docker commands

Check service status:

```powershell
docker compose ps
```

Follow application logs:

```powershell
docker compose logs -f frontend backend queue-worker
```

Stop the application without deleting its data:

```powershell
docker compose down
```

Restart it later:

```powershell
docker compose up -d
```

> Warning: `docker compose down -v` deletes the database and other persisted Docker data. Use it only when you intentionally want a clean reset.

## Option 2: Run only the React frontend

Use this option to preview the interface quickly. Login and API-backed features require the Laravel backend running on port `8000`.

### Requirements

- Node.js 22 or newer
- pnpm 10

From the project root, run:

```powershell
pnpm install
pnpm dev
```

Then open [http://localhost:3000](http://localhost:3000). If port `3000` is occupied, Vite prints the alternate URL in the terminal.

Stop the development server with `Ctrl+C`.

## Quick static wireframe

For a no-install visual preview, open `saras-interactive-wireframe.html` directly in a web browser. This is a standalone mockup and does not run the Laravel API or database.

## Troubleshooting

- **A port is already in use:** stop the conflicting local service or change the corresponding host-side port in `docker-compose.yml`.
- **Docker services are still starting:** run `docker compose ps`, then inspect errors with `docker compose logs --tail=100 <service-name>`.
- **Login fails after first startup:** confirm the migration/seed command completed successfully and that both `APP_KEY` and `JWT_SECRET` are set in the root `.env`.
- **Frontend changes do not appear in Docker:** rebuild it with `docker compose up -d --build frontend`.
- **AI grading is unavailable:** check Ollama with `docker compose logs --tail=100 ollama`. A model must also be installed in the Ollama container before AI assessment can run.
