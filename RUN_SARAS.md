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
```

Start and build all services:

```powershell
docker compose up -d --build
```

Initialize the database with the sample accounts and data:

```powershell
docker compose exec backend php artisan migrate:fresh --seed
```

To enable every AI-grading route, download the models expected by the backend. This is optional for basic UI and account testing and can take significant time and disk space:

```powershell
docker compose exec ollama ollama pull llama3.1
docker compose exec ollama ollama pull qwen3
docker compose exec ollama ollama pull qwen2.5-coder
```

Open the application at [http://localhost](http://localhost). The frontend is also available directly at [http://localhost:3000](http://localhost:3000), and the API at [http://localhost:8000/api](http://localhost:8000/api).

### Sample accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@smccnasipit.edu.ph` | `admin123` |
| Faculty | `rdelacruz@smccnasipit.edu.ph` | `faculty123` |
| Student | `fferrer@smccnasipit.edu.ph` | `student123` |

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
