# SARAS — AI Handoff Document

> **Purpose:** This document is written for the next AI agent (or developer) continuing work on SARAS. It describes the full system architecture, what has been built, what still needs to be done, known bugs, and exact file locations for every component. Read this entire document before making any changes.

---

## 1. What is SARAS?

**SARAS** stands for **Skill-Based Automated Revalida Assessment System**. It is a web application for **Saint Michael College of Caraga (SMCC) — CCIS Department**. It automates the grading of the annual "Revalida" practical IT exam where students submit files (Word documents, Excel spreadsheets, code files, SQL scripts) and the system:

1. Runs **deterministic checks** (file structure, formula presence, syntax validation)
2. Sends the file content to a **local LLM (Ollama)** for AI-based rubric scoring
3. Executes code via **Judge0** for runtime validation
4. Presents results to a **faculty member** who confirms or overrides the AI score
5. Shows the **final confirmed score** to the student

### Roles
| Role | Access |
|---|---|
| **Student** | Submit files, track grading pipeline, view results |
| **Faculty** | Review AI scores, confirm/override, view analytics, manage rubrics |
| **Admin** | Manage exams, users, room assignments, view audit log |

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18 + TypeScript + Vite + TailwindCSS + Wouter (routing) + Sonner (toasts) + Lucide (icons) |
| **Backend** | Laravel 11 (PHP 8.2+) + JWT Auth (`tymon/jwt-auth`) |
| **Database** | MySQL 8.0 (SQLite supported for local dev) |
| **AI Grading** | Ollama (local LLM server) — models: `llama3.1`, `qwen3`, `qwen2.5-coder` |
| **Code Execution** | Judge0 (self-hosted sandbox) |
| **Cache/Queue** | Redis |
| **Reverse Proxy** | Nginx |
| **Containerization** | Docker + Docker Compose |

---

## 3. Repository Structure

```
SARAS/
├── client/                          # React frontend (Vite)
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.ts            # Axios instance with JWT interceptors + auto-refresh
│   │   │   └── services.ts          # All API service modules (authApi, examsApi, etc.)
│   │   ├── contexts/
│   │   │   ├── AuthContext.tsx      # JWT auth state, login/logout, hasRole()
│   │   │   └── ThemeContext.tsx     # Light/dark theme
│   │   ├── components/
│   │   │   └── saras/
│   │   │       └── AppShell.tsx     # Main layout: sidebar + topbar (reads user from AuthContext)
│   │   ├── pages/
│   │   │   ├── Login.tsx            # JWT login, redirects by real role
│   │   │   ├── Register.tsx         # 2-step: Student ID lookup → set password
│   │   │   ├── ForgotPassword.tsx   # Request password reset token
│   │   │   ├── ResetPassword.tsx    # Use token to set new password
│   │   │   ├── student/
│   │   │   │   ├── Dashboard.tsx    # Live submissions, skill scores, radar chart
│   │   │   │   ├── Submit.tsx       # File upload portal (4 skill tabs, real FormData upload)
│   │   │   │   ├── Tracking.tsx     # Live 5-second polling of grading pipeline status
│   │   │   │   ├── Results.tsx      # Final scores, AI feedback, deterministic check evidence
│   │   │   │   └── ResultsDatabase.tsx  # ⚠️ STILL USES MOCK DATA — needs to be replaced
│   │   │   ├── faculty/
│   │   │   │   ├── Overview.tsx     # Live KPI dashboard + review queue
│   │   │   │   ├── Review.tsx       # Full submission review: accept AI score or override
│   │   │   │   ├── Rubrics.tsx      # Rubric CRUD with live API, weight validation
│   │   │   │   └── Analytics.tsx    # Radar + bar charts, CSV export (live API)
│   │   │   └── admin/
│   │   │       ├── Exams.tsx        # Exam CRUD + activate/close (live API)
│   │   │       ├── Audit.tsx        # Audit log table (live API)
│   │   │       ├── Users.tsx        # User management CRUD (live API)
│   │   │       └── RoomAssignments.tsx  # Room assignments + CSV upload (live API)
│   │   ├── App.tsx                  # Routes + ProtectedRoute component
│   │   └── lib/
│   │       └── mockData.ts          # ⚠️ Still imported for SMCC_LOGO constant and ResultsDatabase
│   ├── public/
│   │   ├── images/smcc-logo.png     # SMCC logo used on login/register pages
│   │   └── sample-room-assignments.csv  # Template for CSV upload
│   ├── .env                         # VITE_API_URL — leave empty/commented for Vite proxy
│   └── vite.config.ts               # Vite proxy: /api → http://localhost:8000
│
├── server-backend/                  # Laravel 11 backend
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/
│   │   │   │   ├── AuthController.php         # login, register, me, refresh, logout, forgotPassword, resetPassword, lookupStudent
│   │   │   │   ├── ExamController.php         # CRUD + activate/close
│   │   │   │   ├── SubmissionController.php   # File upload, list, show, download
│   │   │   │   ├── GradingController.php      # Full pipeline: runChecks → runAiAssessment → startGrading
│   │   │   │   ├── FacultyController.php      # reviewQueue, dashboard, getReview, submitReview, updateReview
│   │   │   │   ├── RubricController.php       # CRUD + templates + bulkCriteria
│   │   │   │   ├── AnalyticsController.php    # examOverview, bySkill, bySection, studentHistory, export
│   │   │   │   ├── AdminController.php        # auditLogs, users CRUD
│   │   │   │   ├── RoomAssignmentController.php  # CRUD + lookup + CSV/XLSX upload
│   │   │   │   └── RoomController.php         # Room CRUD
│   │   │   └── Middleware/
│   │   │       └── CheckRole.php              # Role-based access: role:student,faculty,admin
│   │   ├── Models/
│   │   │   ├── User.php             # Implements JWTSubject; role field
│   │   │   ├── Exam.php             # status: draft|active|closed
│   │   │   ├── ExamSkill.php        # Skill areas per exam
│   │   │   ├── Submission.php       # Core submission record
│   │   │   ├── SubmissionFile.php   # Uploaded file metadata
│   │   │   ├── DeterministicCheck.php  # Per-check result (pass/fail + details JSON)
│   │   │   ├── AiAssessment.php     # Ollama result: score, feedback, confidence, model_used
│   │   │   ├── FinalScore.php       # ai_score, faculty_score, final_score, status
│   │   │   ├── Rubric.php           # Rubric header (exam_id, skill_area, name)
│   │   │   ├── RubricCriterion.php  # Criterion rows (name, weight, description)
│   │   │   ├── Room.php             # Room (name, capacity, time_slot)
│   │   │   ├── RoomAssignment.php   # Student ↔ Room assignment
│   │   │   ├── Instructor.php       # Instructor (name, email, department)
│   │   │   ├── AuditLog.php         # Action log (user_id, action, resource_type, resource_id)
│   │   │   └── Role.php             # Role lookup table
│   │   └── Services/
│   │       ├── OllamaService.php    # HTTP client to Ollama; assess(), isAvailable(), prompt routing per skill
│   │       ├── Judge0Service.php    # HTTP client to Judge0; submit(), getResult(), detectLanguage()
│   │       └── FileParserService.php  # Shells out to Python scripts; parseDocx(), parseXlsx(), parseSql(), parseCode()
│   ├── database/
│   │   ├── migrations/              # 18 migrations in correct dependency order
│   │   └── seeders/
│   │       └── SarasSeeder.php      # Seeds: 1 admin, 1 faculty, 3 students, 1 exam, rooms, assignments
│   ├── routes/
│   │   └── api.php                  # All API routes (see Section 5)
│   ├── scripts/parsers/
│   │   ├── parse_docx.py            # Python: extracts headings, word count, styles from DOCX
│   │   └── parse_xlsx.py            # Python: extracts sheet names, formulas, row counts from XLSX
│   ├── config/
│   │   ├── auth.php                 # JWT guard configured as 'api' driver
│   │   └── cors.php                 # Allows localhost:3000 and localhost:5173
│   ├── .env.example                 # All environment variables documented
│   └── setup-local.sh               # One-command local setup script
│
├── nginx/nginx.conf                 # Nginx reverse proxy config
├── docker-compose.yml               # Full stack: frontend, backend, mysql, redis, ollama, judge0, nginx
├── Dockerfile.frontend              # Frontend Docker image
├── README.md                        # Setup guide + architecture overview
├── CHECKLIST.md                     # Implementation checklist
└── AI_HANDOFF.md                    # This file
```

---

## 4. Database Schema (18 Tables)

```
users               id, name, email, password, role (student|faculty|admin)
roles               id, name, guard_name
rooms               id, name, capacity, time_slot
instructors         id, name, email, department
exams               id, name, date, time_limit, instructions, status (draft|active|closed)
exam_skills         id, exam_id→exams, skill_area (word|spreadsheet|programming|database)
rubrics             id, exam_id→exams, skill_area, name, description
rubric_criteria     id, rubric_id→rubrics, name, weight, description, max_score
submissions         id, student_id→users, exam_id→exams, skill_area, status, submitted_at
submission_files    id, submission_id→submissions, file_type, file_path, original_name, file_size, mime_type
deterministic_checks id, submission_id→submissions, check_type, status (pass|fail|warning), details (JSON), score
ai_assessments      id, submission_id→submissions, model_used, score, confidence, feedback, assessed_at
final_scores        id, submission_id→submissions, ai_score, faculty_score, final_score, status (provisional|confirmed|overridden), faculty_feedback, reviewed_by→users, confirmed_at
audit_logs          id, user_id→users, action, resource_type, resource_id, ip_address, details (JSON)
room_assignments    id, student_id (string), student_name, section, room_id→rooms, instructor_id→instructors, time_slot, date
personal_access_tokens (Laravel Sanctum — installed but JWT is used instead)
cache               (Laravel cache table)
jobs                (Laravel queue table)
```

---

## 5. API Routes Summary

All routes are prefixed with `/api`. Auth routes are public; all others require `Authorization: Bearer <JWT>`.

### Auth (Public)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Login → returns JWT token + user |
| POST | `/auth/register` | Register new student account |
| POST | `/auth/register/lookup` | Step 1 of registration: lookup student by ID |
| POST | `/auth/forgot-password` | Request reset token (logged to Laravel log in dev) |
| POST | `/auth/reset-password` | Reset password with token |

### Auth (Protected)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/auth/me` | Get current user |
| POST | `/auth/logout` | Invalidate JWT |
| POST | `/auth/refresh` | Refresh JWT token |

### Exams (All authenticated)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/exams` | List all exams |
| GET | `/exams/{id}` | Single exam |
| GET | `/exams/{id}/skills` | Skill areas for exam |
| POST | `/exams` | Create exam (faculty/admin) |
| PUT | `/exams/{id}` | Update exam (faculty/admin) |
| DELETE | `/exams/{id}` | Delete exam (faculty/admin) |
| POST | `/exams/{id}/activate` | Set status=active (faculty/admin) |
| POST | `/exams/{id}/close` | Set status=closed (faculty/admin) |

### Submissions (All authenticated)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/submissions` | List (student sees own; faculty/admin sees all) |
| POST | `/submissions` | Upload file (multipart/form-data: exam_id, skill_area, file) |
| GET | `/submissions/{id}` | Full detail with files, checks, AI, score |
| POST | `/submissions/{id}/grade` | Start full grading pipeline |
| POST | `/submissions/{id}/run-checks` | Run deterministic checks only |
| GET | `/submissions/{id}/checks` | Get check results |
| POST | `/submissions/{id}/run-ai-assessment` | Run AI assessment only |
| GET | `/submissions/{id}/ai-assessment` | Get AI assessment result |
| GET | `/submissions/{id}/grading-status` | Live pipeline status (poll this) |
| POST | `/submissions/{id}/confirm-score` | Faculty confirm score (faculty/admin) |

### Faculty (faculty/admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/faculty/review-queue` | Submissions with status=provisional or flagged |
| GET | `/faculty/dashboard` | KPI counts |
| GET | `/faculty/submissions/{id}/review` | Full submission for review |
| POST | `/faculty/submissions/{id}/review` | Submit confirmed score + feedback |
| PUT | `/faculty/submissions/{id}/review` | Update review |

### Rubrics (All authenticated)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/rubrics` | List all rubrics |
| GET | `/rubrics/templates` | Built-in rubric templates |
| GET | `/rubrics/{id}` | Single rubric with criteria |
| POST | `/rubrics` | Create rubric (faculty/admin) |
| PUT | `/rubrics/{id}` | Update rubric (faculty/admin) |
| DELETE | `/rubrics/{id}` | Delete rubric (faculty/admin) |
| POST | `/rubrics/from-template` | Create from template (faculty/admin) |
| POST | `/rubrics/{id}/criteria/bulk` | Save all criteria at once (faculty/admin) |

### Analytics (faculty/admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/analytics/exam/{id}/overview` | Total, graded, pending, avg score |
| GET | `/analytics/exam/{id}/by-skill` | Avg score per skill area |
| GET | `/analytics/exam/{id}/by-section` | Avg score per section |
| GET | `/analytics/student/{id}/history` | Student's submission history |
| GET | `/analytics/export` | Download CSV export |

### Admin (admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/room-assignments` | List all room assignments |
| POST | `/admin/room-assignments/upload` | Bulk CSV/XLSX upload |
| GET | `/admin/room-assignments/{id}` | Single assignment |
| GET | `/admin/room-assignments/lookup/{studentId}` | Lookup by student ID |
| PUT | `/admin/room-assignments/{id}` | Update assignment |
| DELETE | `/admin/room-assignments/{id}` | Delete assignment |
| GET | `/admin/rooms` | List rooms |
| POST | `/admin/rooms` | Create room |
| PUT | `/admin/rooms/{id}` | Update room |
| DELETE | `/admin/rooms/{id}` | Delete room |
| GET | `/admin/audit-logs` | Paginated audit log |
| GET | `/admin/audit-logs/{id}` | Single log entry |
| GET | `/admin/users` | List all users |
| POST | `/admin/users` | Create user |
| PUT | `/admin/users/{id}` | Update user |
| DELETE | `/admin/users/{id}` | Delete user |

---

## 6. What Is DONE ✅

### Backend
- [x] Laravel 11 project with MySQL + SQLite support
- [x] JWT authentication (login, register, refresh, logout, me)
- [x] Role-based middleware (`CheckRole`) for student/faculty/admin
- [x] All 18 database migrations in correct dependency order
- [x] Database seeder with demo users, exam, rooms, assignments
- [x] Full exam CRUD + status workflow (draft → active → closed)
- [x] File upload endpoint (stores to `storage/app/submissions/{id}/`)
- [x] Deterministic checks for all 4 skill areas (word, spreadsheet, programming, database)
- [x] Ollama AI assessment integration with heuristic fallback
- [x] Judge0 code execution integration
- [x] Python DOCX and XLSX parsers (`scripts/parsers/`)
- [x] Full grading pipeline controller (`GradingController`)
- [x] Faculty review endpoints (accept/override score)
- [x] Analytics endpoints (overview, by-skill, by-section, CSV export)
- [x] Admin user management CRUD
- [x] Room assignment CRUD + robust CSV/XLSX bulk upload
- [x] Password reset flow (token stored in DB, logged to Laravel log in dev)
- [x] 2-step student registration with room lookup
- [x] Audit logging for all key actions
- [x] OpenAPI 3.0 spec at `server-backend/public/api-docs/openapi.yaml`
- [x] Docker Compose with all services (frontend, backend, mysql, redis, ollama, judge0, nginx)

### Frontend
- [x] Axios API client with JWT interceptors and auto-refresh on 401
- [x] `AuthContext` — login state, role detection, `hasRole()`, `isAuthenticated`
- [x] Protected routes by role (redirects to `/` if unauthorized)
- [x] `Login.tsx` — real JWT auth, redirects by actual JWT role (not clicked tab)
- [x] `Register.tsx` — 2-step: Student ID lookup → set password
- [x] `ForgotPassword.tsx` — request reset token
- [x] `ResetPassword.tsx` — use token to set new password
- [x] `Submit.tsx` — real file upload with FormData, exam selector, grading trigger
- [x] `Dashboard.tsx` (Student) — live submissions list, skill score cards
- [x] `Tracking.tsx` (Student) — live 5-second polling of pipeline status
- [x] `Results.tsx` (Student) — live final scores, AI feedback, check evidence accordion
- [x] `Overview.tsx` (Faculty) — live KPI cards + review queue table
- [x] `Review.tsx` (Faculty) — full submission review, accept/override controls
- [x] `Rubrics.tsx` (Faculty) — rubric CRUD with live API, weight validation bar
- [x] `Analytics.tsx` (Faculty) — radar + bar charts, CSV export (live API)
- [x] `Exams.tsx` (Admin) — exam CRUD + activate/close/delete (live API)
- [x] `Audit.tsx` (Admin) — live audit log table
- [x] `Users.tsx` (Admin) — user management CRUD with role filter tabs
- [x] `RoomAssignments.tsx` (Admin) — room assignments + CSV upload + Download Template button
- [x] `AppShell.tsx` — reads user from AuthContext (not mockData), shows real name/email

---

## 7. What Is NOT DONE ❌ — Remaining Work

### Priority 1 — Critical (breaks demo flow)

#### 7.1 `ResultsDatabase.tsx` still uses mock data
**File:** `client/src/pages/student/ResultsDatabase.tsx`
**Problem:** This page imports `databaseResult` from `@/lib/mockData` and renders hardcoded data.
**Fix needed:** Rewrite it exactly like `Results.tsx` — use `submissionsApi.list()` and `gradingApi.getStatus()` to load real data. The page is currently routed at `/student/results-database` but this route is not linked from anywhere visible.
**Note:** Consider whether this page is even needed separately from `Results.tsx`. `Results.tsx` already handles all 4 skill areas dynamically.

#### 7.2 Audit log endpoint mismatch
**File:** `client/src/api/services.ts` line ~260
**Problem:** `adminApi.getAuditLog()` calls `/admin/audit-log` (singular) but the backend route is `/admin/audit-logs` (plural).
**Fix needed:** Change `api.get('/admin/audit-log')` to `api.get('/admin/audit-logs')` in `services.ts`.

#### 7.3 Password reset email not sent
**File:** `server-backend/app/Http/Controllers/AuthController.php` — `forgotPassword()` method
**Problem:** The reset token is only `Log::info()`-ed to the Laravel log file. No email is sent. For a real demo, the user cannot receive the token without checking server logs.
**Fix needed:** Either:
  - Option A: Install `laravel/mail` with a free SMTP service (Mailtrap for dev, Mailgun/Resend for prod) and send a real email.
  - Option B (simpler for demo): Return the token directly in the API response with a warning message (acceptable for thesis demo, not for production).

### Priority 2 — Important (affects completeness)

#### 7.4 Grading pipeline not auto-triggered after submission
**File:** `client/src/pages/student/Submit.tsx` — `handleSubmit()` function
**Current behavior:** After uploading, it calls `gradingApi.startGrading(submission.id).catch(() => {})` — this fires and forgets. If the backend is slow or the grading fails silently, the student sees a stuck "submitted" status.
**Fix needed:** Either:
  - Use Laravel Queues (Redis) to run grading asynchronously and update status in DB.
  - Or add a retry mechanism in the frontend polling.

#### 7.5 Submission status values are inconsistent
**Problem:** The backend uses statuses like `submitted`, `checking`, `checked`, `ai_grading`, `ai_done`, `provisional`, `graded`. The frontend `Tracking.tsx` maps these to pipeline steps. But `GradingController::startGrading()` sets status to `processing` then calls `runChecks` and `runAiAssessment` synchronously — if it times out, the status stays `processing` forever.
**Fix needed:** Use Laravel Queues (`dispatch()`) to run the grading pipeline as a background job so the HTTP request returns immediately with `202 Accepted`.

#### 7.6 No queue worker running
**Related to 7.5.** If you add queue-based grading, you need to run `php artisan queue:work` in a separate process. The `docker-compose.yml` does not have a queue worker service.
**Fix needed:** Add a `queue-worker` service to `docker-compose.yml` that runs `php artisan queue:work --sleep=3 --tries=3`.

#### 7.7 File download for faculty review
**File:** `client/src/pages/faculty/Review.tsx`
**Problem:** The review page shows the submission details but there is no button to download the original submitted file so the faculty can open it in their own software.
**Fix needed:** Add a download button that calls `GET /submissions/{id}/files/{fileId}/download`. The backend endpoint already exists in `SubmissionController::downloadFile()`.

### Priority 3 — Polish (nice to have)

#### 7.8 Swagger UI not served
**File:** `server-backend/public/api-docs/openapi.yaml` exists but there is no UI to view it.
**Fix needed:** Either:
  - Add `swagger-ui-dist` as a static asset and serve it at `/api/docs`.
  - Or just direct users to paste the YAML into [editor.swagger.io](https://editor.swagger.io).

#### 7.9 Mobile responsiveness
Several pages use fixed-width tables and wide layouts that break on small screens. Key pages to fix:
- `RoomAssignments.tsx` — the table overflows on mobile
- `Analytics.tsx` — the charts need responsive containers
- `Review.tsx` — the side-by-side layout needs to stack on mobile

#### 7.10 GitHub Actions CI/CD
No `.github/workflows/` directory exists. A basic CI pipeline should:
1. Run `composer install` and `php artisan test` on every push
2. Run `pnpm install` and `pnpm build` to check for TypeScript errors
3. (Optional) Deploy to a VPS on merge to `main`

#### 7.11 Production deployment
The `docker-compose.yml` is production-ready but has not been deployed. Steps needed:
1. Provision a VPS (Ubuntu 22.04+, 4GB RAM minimum for Ollama)
2. Install Docker + Docker Compose
3. Clone the repo, copy `.env.example` to `.env`, fill in secrets
4. Run `docker compose up -d`
5. Run `docker compose exec backend php artisan migrate --seed`
6. Pull Ollama models: `docker compose exec ollama ollama pull llama3.1`
7. Set up SSL with Certbot/Let's Encrypt

#### 7.12 Ollama model pre-loading
The `docker-compose.yml` starts Ollama but does not pull the required models. First run will fail until models are downloaded.
**Fix needed:** Add an init script or `docker-compose.yml` healthcheck that runs:
```bash
ollama pull llama3.1
ollama pull qwen3
ollama pull qwen2.5-coder
```

---

## 8. Known Bugs

| # | Bug | Location | Severity |
|---|---|---|---|
| B1 | `adminApi.getAuditLog()` calls wrong URL (`/admin/audit-log` vs `/admin/audit-logs`) | `services.ts` | Medium |
| B2 | `ResultsDatabase.tsx` uses hardcoded mock data | `pages/student/ResultsDatabase.tsx` | High |
| B3 | Password reset token only logged, not emailed | `AuthController::forgotPassword()` | Medium |
| B4 | Grading pipeline runs synchronously — can timeout on large files | `GradingController::startGrading()` | Medium |
| B5 | `docker-compose.yml` VITE_API_URL set to `http://localhost:8000/api` — wrong for Docker networking | `docker-compose.yml` line ~frontend env | Low |
| B6 | No queue worker in Docker Compose | `docker-compose.yml` | Low |
| B7 | Faculty cannot download original submitted file from Review page | `Review.tsx` | Medium |

---

## 9. Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Student** | `fferrer@smccnasipit.edu.ph` | `student123` |
| **Faculty** | `rdelacruz@smccnasipit.edu.ph` | `faculty123` |
| **Admin** | `admin@smccnasipit.edu.ph` | `admin123` |

Additional seeded students: `jdelacruz@smccnasipit.edu.ph`, `mreyes@smccnasipit.edu.ph`, `pbautista@smccnasipit.edu.ph` (all password: `student123`)

---

## 10. Local Development Setup

### Prerequisites
- PHP 8.2+ with extensions: `pdo_mysql`, `pdo_sqlite`, `sodium`, `mbstring`, `xml`, `curl`, `zip`
- Composer
- Node.js 18+ and pnpm (`npm install -g pnpm`)
- MySQL 8.0 (or use SQLite for quick dev — default)

### Steps
```bash
# 1. Clone
git clone https://github.com/frenzelferrer/SARAS-PROTOYPE.git SARAS
cd SARAS

# 2. Backend setup
cd server-backend
composer install
bash setup-local.sh   # creates .env, generates keys, migrates + seeds
php artisan serve --port=8000

# 3. Frontend setup (new terminal)
cd ..
pnpm install
pnpm dev   # starts at http://localhost:3000
```

### Important: client/.env
The `client/.env` file must NOT have `VITE_API_URL` set (or it must be commented out) for the Vite proxy to work:
```env
# VITE_API_URL=http://localhost:8000/api   ← keep this commented out
```
The `vite.config.ts` proxies `/api` → `http://localhost:8000` automatically in dev mode.

---

## 11. Key Files to Read Before Making Changes

If you are an AI agent starting fresh, read these files in order:

1. `AI_HANDOFF.md` — this file (you are reading it)
2. `client/src/App.tsx` — all routes and role protection
3. `client/src/api/services.ts` — all API methods available to frontend
4. `client/src/contexts/AuthContext.tsx` — how auth state works
5. `server-backend/routes/api.php` — all backend routes
6. `server-backend/app/Http/Controllers/GradingController.php` — grading pipeline
7. `server-backend/app/Http/Controllers/AuthController.php` — auth + registration
8. `server-backend/database/seeders/SarasSeeder.php` — what demo data exists

---

## 12. Recommended Next Session Tasks (In Order)

1. **Fix Bug B1** — Change `getAuditLog()` in `services.ts` from `/admin/audit-log` to `/admin/audit-logs`
2. **Fix Bug B2** — Rewrite `ResultsDatabase.tsx` to use live API (or delete it if redundant with `Results.tsx`)
3. **Fix Bug B7** — Add file download button to `Review.tsx` calling `GET /submissions/{id}/files/{fileId}/download`
4. **Fix Bug B3** — Add email sending to `forgotPassword()` (use Mailtrap for dev)
5. **Fix Bug B4** — Move grading pipeline to Laravel Queue job (`php artisan make:job GradeSubmission`)
6. **Fix Bug B6** — Add queue worker service to `docker-compose.yml`
7. **Fix Bug B5** — Fix Docker Compose frontend `VITE_API_URL` to use internal Docker network URL
8. **Add Ollama model init** — Add a startup script to pull required models
9. **Mobile responsiveness** — Fix table overflow on small screens
10. **GitHub Actions** — Add `.github/workflows/ci.yml`

---

*Last updated: 2026-07-24 by Manus AI*
*Repository: https://github.com/frenzelferrer/SARAS-PROTOYPE*
