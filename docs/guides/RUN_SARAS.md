# Run SARAS locally

Run these PowerShell commands from the repository root. Choose the workflow that fits your task.

| Goal | Start here |
| --- | --- |
| Preview the sign-in screen | [Frontend preview](#frontend-preview) |
| Check grading, roles and score release with synthetic records | [Isolated tests](#isolated-tests) |
| Run the application against a dedicated local MySQL database | [Docker setup](#docker-setup) |

## Frontend preview

Use Node.js 22.12+ and the project's pnpm 10.4.1. Keep the lockfile and the `patches/` directory together.

```powershell
pnpm install --frozen-lockfile
pnpm exec vite --host 127.0.0.1
```

Open the address Vite prints, usually [http://127.0.0.1:3000](http://127.0.0.1:3000). Stop Vite with Ctrl+C. For a static mockup without dependencies, open the [interactive wireframe](../diagrams/saras-interactive-wireframe.html).

Sign-in and assessment data need Laravel. [Vite](../../vite.config.ts) reads environment files from the repository root. Leave `VITE_API_URL` unset to forward `/api` to `http://localhost:8000`. The [API health endpoint](http://localhost:8000/api/health) should return `status` equal to `ok` when the backend is available.

## Isolated tests

Use a development checkout with synthetic data. These checks can run without the Docker stack. Install the frontend dependencies above, then run the TypeScript, Vitest and build checks.

```powershell
npm run check
npm test
npm run build
```

### Laravel and document parsers

Use a fresh PowerShell session with PHP 8.3 or 8.4, Composer and Python 3.10+ available. Enable PHP's SQLite PDO driver, ZIP, XML, mbstring and fileinfo extensions. The Python tests cover XLSX. PHPUnit also exercises DOCX extraction and the PHP fallback.

```powershell
python -m venv .tmp_verify/parsers
$env:SARAS_PARSER_PYTHON = (Resolve-Path .tmp_verify/parsers/Scripts/python.exe).Path
& $env:SARAS_PARSER_PYTHON -m pip install -r server-backend/scripts/parsers/requirements.txt
& $env:SARAS_PARSER_PYTHON -B -m unittest discover -s server-backend/scripts/parsers -p "test_*.py" -v

Push-Location server-backend
composer install
composer check-platform-reqs --lock
Pop-Location
```

Keep this shell open for the remaining checks. Use temporary keys and the [PHPUnit configuration](../../server-backend/phpunit.xml), which forces SQLite in memory. A cached Laravel configuration can override the test settings. If the guard stops the run, use a clean development checkout.

```powershell
if (Test-Path server-backend/bootstrap/cache/config.php) { throw 'Cached Laravel configuration found' }
$env:APP_ENV = 'testing'
$env:APP_KEY = php -r "echo 'base64:'.base64_encode(random_bytes(32));"
$env:JWT_SECRET = php -r "echo bin2hex(random_bytes(32));"
$env:DB_URL = 'null'
Push-Location server-backend
php vendor/bin/phpunit --colors=never --do-not-cache-result --exclude-filter 'SandboxEvaluationIntegrationTest|SandboxSecurityHardeningTest'
Pop-Location
```

The filter excludes the two Docker test classes. Run those separately with the script below.

### Docker sandbox tests

Use PowerShell 7.4 or later, a local Docker engine running Linux containers, and PHP with both `pdo_sqlite` and `pdo_mysql`. PowerShell 7.3 also works if it supports `$PSNativeCommandUseErrorActionPreference`. The script checks for this preference so failed commands stop the run.

Install the Composer dependencies above. The [sandbox test script](../../tests/run-sandbox.ps1) uses the local `mysql:8.4` and `saras-runner:latest` images. If either is missing, run the corresponding command from the repository root.

```powershell
docker pull mysql:8.4
docker build -t saras-runner:latest -f docker/runner.Dockerfile docker
```

Run the 21 Docker tests without starting the SARAS Compose stack.

```powershell
pwsh -NoProfile -File tests/run-sandbox.ps1
```

The script keeps application records in SQLite memory. It starts a dedicated MySQL container with temporary storage, a fresh password and a random port on `127.0.0.1`. Before PHPUnit runs, the script checks Laravel's database settings and the MySQL hostname. It checks for leftover schemas and evaluation accounts after the tests, then stops the disposable container and removes its network. Each programming fixture runs in a separate container with networking disabled.

To run all 215 backend tests in the same isolated environment as [GitHub CI](../../.github/workflows/ci.yml), install the [parser requirements](../../server-backend/scripts/parsers/requirements.txt) in your test Python environment and run the following from the repository root.

```powershell
$env:SARAS_PARSER_PYTHON = python -c "import docx, sys; print(sys.executable)"
if ($LASTEXITCODE -ne 0) { throw 'The test Python environment needs python-docx.' }
pwsh -NoProfile -File tests/run-sandbox.ps1 -FullSuite
```

Both modes fail on an empty suite or a skipped test. The script generates temporary application and JWT keys. Leave the project's database and environment files unchanged.

### Windows browser tests

Use PowerShell 7 and Microsoft Edge. Leave loopback ports 43280 through 43283 and 43380 through 43383 free. If Edge is installed elsewhere, set `SARAS_BROWSER_BINARY` to the full path to `msedge.exe`.

```powershell
pwsh -NoProfile -File tests/browser/run-phase32.ps1
pwsh -NoProfile -File tests/browser/run-phase33.ps1
```

Each script creates a new SQLite file, seeds synthetic accounts, and starts Vite and two PHP workers. The scripts stop their processes and remove their temporary databases on exit. Look under `server-backend/storage/framework/testing/` for the browser logs and test uploads. Close the test shell before running the application so the temporary environment variables expire.

## Docker setup

Use Docker Compose with Linux containers on an isolated development machine. Check that ports 80, 443, 3000, 3306, 6379 and 8000 are available. The [Compose file](../../docker-compose.yml) publishes the gateway ports on all interfaces. The [gateway](../../nginx/nginx.conf) serves HTTP on port 80.

### Configure a new project

Compose reads `.env` beside `docker-compose.yml`. The Laravel image excludes `server-backend/.env`. Keep existing keys and database passwords when restarting an existing project.

For a fresh checkout, build the backend image and generate two keys. Compose may warn about the missing values during this step. The `--show` commands print the values without writing them to a file.

```powershell
docker compose build backend
docker compose run --rm --no-deps backend php artisan key:generate --show
docker compose run --rm --no-deps backend php artisan jwt:secret --show
```

Create the root `.env` privately. Put the first value, including its `base64:` prefix, in `APP_KEY` and the second in `JWT_SECRET`. Replace each password placeholder with a different local secret. Keep this file out of Git.

```dotenv
APP_KEY=<generated-app-key>
JWT_SECRET=<generated-jwt-secret>
DB_USERNAME=saras_app
DB_PASSWORD=<application-password>
DB_ROOT_PASSWORD=<mysql-root-password>
EVAL_DB_ROOT_PASSWORD=<isolated-evaluation-password>
JUDGE0_DB_PASSWORD=<judge0-postgres-password>
```

### Start the application

The following commands start the application services and their MySQL and Redis dependencies. Use a new, dedicated development database. Verify the target before approving the migration prompt. Compose sets `APP_ENV=production` inside the backend container.

```powershell
docker compose config --quiet
docker compose up -d --build backend reverb frontend nginx
docker compose exec backend php artisan migrate
docker compose up -d --build queue-worker
docker compose ps
Invoke-RestMethod http://localhost/api/health
```

Open [http://localhost](http://localhost) through Nginx so the UI and `/api` share an origin. Port 3000 serves frontend files directly. The health check verifies API reachability. It does not test a login or grading.

Migrations create the schema. They do not create sample accounts. [SarasSeeder](../../server-backend/database/seeders/SarasSeeder.php) requires `APP_ENV=testing` and an empty isolated database. Use the [browser tests](#windows-browser-tests) to exercise signed-in workflows.

The app services above leave the evaluation stack stopped. Phase 3.3 used separate MySQL 8 evaluation, Judge0 for Python, Java and C, and Ollama with `qwen3:8b` (`Q4_K_M`). [SARAS runtime settings](../../server-backend/config/saras.php) disable live evaluation by default. The optional web-grading profile serves historical work. New assessments cover Word Processing, Spreadsheets, Programming and Databases.

### Inspect or stop the stack

```powershell
docker compose logs --tail=100 backend frontend nginx reverb queue-worker
docker compose stop
```

Use `docker compose start` to restart the containers you stopped. After changing frontend source, rebuild it with `docker compose up -d --build frontend`.
