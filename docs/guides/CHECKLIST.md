# SARAS Implementation Checklist

> Last updated: 2026-07-24
> [SARAS repository](https://github.com/zyf3rr3r/SARAS) · [Current project status](../development/PHASE_STATUS.md)

---

## Phase 1 — Project Setup & Infrastructure

- [x] Laravel 11 backend initialized (`server-backend/`)
- [x] MySQL-compatible database schema (18 migrations, correct dependency order)
- [x] JWT authentication via `tymon/jwt-auth`
- [x] Role-based middleware: `student`, `faculty`, `admin`
- [x] CORS configured for `localhost:3000` and `localhost:5173`
- [x] Vite proxy configured — frontend `/api` calls forwarded to Laravel port 8000
- [x] Docker Compose for full stack (Frontend, Backend, MySQL, Redis, Ollama, Judge0, Nginx)
- [x] `.env.example` with all required environment variables documented
- [x] Local setup script (`setup-local.sh`) for one-command initialization
- [x] Database seeder with demo users (student, faculty, admin) and sample data

---

## Phase 2 — Backend API Endpoints

- [x] `POST /api/auth/login` — JWT login
- [x] `POST /api/auth/register` — Account creation
- [x] `POST /api/auth/register/lookup` — 2-step registration: Student ID room lookup
- [x] `POST /api/auth/forgot-password` — Password reset request
- [x] `POST /api/auth/reset-password` — Password reset with token
- [x] `POST /api/auth/logout` — JWT invalidation
- [x] `GET /api/auth/me` — Authenticated user profile
- [x] `POST /api/auth/refresh` — JWT token refresh
- [x] `GET/POST /api/exams` — Exam list and creation
- [x] `GET/PUT/DELETE /api/exams/{id}` — Exam CRUD
- [x] `POST /api/exams/{id}/activate` — Activate exam
- [x] `POST /api/exams/{id}/close` — Close exam
- [x] `GET/POST /api/submissions` — Submission list and file upload
- [x] `GET /api/submissions/{id}` — Submission detail
- [x] `POST /api/submissions/{id}/grade` — Start full grading pipeline
- [x] `POST /api/submissions/{id}/run-checks` — Deterministic checks only
- [x] `POST /api/submissions/{id}/run-ai-assessment` — AI assessment only
- [x] `GET /api/submissions/{id}/grading-status` — Live pipeline status
- [x] `POST /api/submissions/{id}/confirm-score` — Faculty score confirmation
- [x] `GET /api/faculty/review-queue` — Pending review queue
- [x] `GET /api/faculty/dashboard` — Faculty KPIs
- [x] `GET /api/faculty/submissions/{id}/review` — Full submission for review
- [x] `GET /api/analytics/overview` — Overall KPIs
- [x] `GET /api/analytics/by-skill` — Per-skill breakdown
- [x] `GET /api/analytics/by-section` — Per-section breakdown
- [x] `GET /api/analytics/export` — CSV export
- [x] `GET /api/admin/audit-log` — System audit log
- [x] `GET/POST /api/admin/users` — User management
- [x] `GET /api/admin/room-assignments` — Room assignment list
- [x] `POST /api/admin/room-assignments/upload` — Bulk CSV/XLSX upload
- [x] `GET/POST /api/admin/rooms` — Room management
- [x] `GET/POST/DELETE /api/rubrics` — Rubric management

---

## Phase 3 — Grading Pipeline

- [x] `OllamaService` — Local LLM integration with model selection per skill area
- [x] `OllamaService::assess()` — High-level assessment method with prompt routing
- [x] `Judge0Service` — Code execution and syntax validation
- [x] `FileParserService::parseDocx()` — DOCX structure, heading, word count extraction
- [x] `FileParserService::parseXlsx()` — XLSX formula, sheet, row count extraction
- [x] `FileParserService::parseSql()` — SQL statement counting and syntax validation
- [x] `FileParserService::parseCode()` — Code file parsing with language detection
- [x] `FileParserService::parseFile()` — Generic dispatcher by skill area
- [x] `GradingController::runChecks()` — 4-check deterministic validation per skill
- [x] `GradingController::runAiAssessment()` — Ollama integration with heuristic fallback
- [x] `GradingController::startGrading()` — Full pipeline (checks → AI)
- [x] `GradingController::confirmScore()` — Faculty accept/override with audit log
- [x] Heuristic scoring fallback when Ollama is unavailable
- [x] Audit log entry created for every grading action

---

## Phase 4 — Frontend Integration

- [x] Axios API client with JWT interceptors and auto-refresh
- [x] `AuthContext` — React context for login state, role detection, route protection
- [x] Protected routes by role (student/faculty/admin)
- [x] `Login.tsx` — Real JWT authentication
- [x] `Register.tsx` — 2-step registration: Student ID lookup → set password
- [x] `Submit.tsx` — Real file upload with `FormData`, exam selector, grading trigger
- [x] `Dashboard.tsx` (Student) — Live submissions, skill scores, radar chart
- [x] `Tracking.tsx` (Student) — Live pipeline status with 5-second polling
- [x] `Overview.tsx` (Faculty) — Live review queue and KPI stats
- [x] `Review.tsx` (Faculty) — Full submission review with accept/override controls
- [x] `Exams.tsx` (Admin) — Real exam CRUD with activate/close/delete
- [x] `Audit.tsx` (Admin) — Live audit log table
- [x] All API service methods defined in `services.ts`

---

## Phase 5 — Documentation

- [x] `README.md` — Full setup guide, architecture overview, demo credentials
- [x] `CHECKLIST.md` — This file
- [x] `public/api-docs/openapi.yaml` — Full OpenAPI 3.0 specification (35+ endpoints)
- [x] `docker-compose.yml` — Production-ready multi-service deployment
- [x] `.env.example` — All environment variables documented

---

## Pending / Future Work

- [ ] Email delivery for password reset (currently logs token to Laravel log)
- [ ] Real-time WebSocket notifications for grading pipeline updates
- [ ] Student Results page connected to live API (currently shows mock data)
- [ ] Faculty Analytics page connected to live API
- [ ] Admin Room Assignments page connected to live API
- [ ] GitHub Actions CI/CD pipeline
- [ ] Production deployment (VPS + SSL + domain)
- [ ] Ollama model pre-loading and health check endpoint
- [ ] Judge0 self-hosted instance configuration
- [ ] Mobile responsiveness testing
- [ ] Load testing and performance optimization

---

## Demo Credentials

| Role | Sign-in identifier | Password |
|---|---|---|
| Student | `2022-01438` | `student123` |
| Faculty | `rdelacruz@smccnasipit.edu.ph` | `faculty123` |
| Admin | `admin@smccnasipit.edu.ph` | `admin123` |
