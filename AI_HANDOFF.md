# SARAS — AI Handoff Document

> **Purpose:** This document is written for the next AI agent (or developer) continuing work on SARAS. It describes the full system architecture, what has been built, what still needs to be done, known bugs, and exact file locations for every component. Read this entire document before making any changes.

> [!IMPORTANT]
> **CORE ARCHITECTURAL DIRECTIVE (USER MANDATE):**
> **Do not focus on handling 300 students or large-scale concurrency yet.** First and foremost, focus strictly on **system functionality**: specifically that the automatic checking engine for all 4 core skill domains (**Word, Excel/Spreadsheet, Database/SQL, and Programming**) is 100% functional, deterministic, accurate, and performs reliably. Only once all four skill checkers perform reliably and accurately should the project proceed to large-scale student load handling.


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
│   │   │   │   ├── Results.tsx      # Final scores, AI feedback, deterministic check evidence (all 4 skills)
│   │   │   │   └── ResultsDatabase.tsx  # ✅ FIXED (B2) — now uses live API, scoped to database skill
│   │   │   ├── faculty/
│   │   │   │   ├── Overview.tsx     # Live KPI dashboard + review queue
│   │   │   │   ├── Review.tsx       # ✅ FIXED (B7) — full submission review + file download buttons
│   │   │   │   ├── Rubrics.tsx      # Rubric CRUD with live API, weight validation
│   │   │   │   └── Analytics.tsx    # Radar + bar charts, CSV export (live API)
│   │   │   └── admin/
│   │   │       ├── Exams.tsx        # Exam CRUD + activate/close (live API)
│   │   │       ├── Audit.tsx        # Audit log table (live API)
│   │   │       ├── Users.tsx        # User management CRUD (live API)
│   │   │       └── RoomAssignments.tsx  # Room assignments + CSV upload (live API)
│   │   ├── App.tsx                  # Routes + ProtectedRoute component
│   │   └── lib/
│   │       ├── mockData.ts          # ⚠️ Still exists but NO LONGER imported by any page
│   │       ├── constants.ts         # ✅ NEW — SMCC_LOGO and other shared constants (use this, not mockData)
│   │       └── utils.ts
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
| GET | `/submissions/{id}/files` | List uploaded files for a submission |
| GET | `/submissions/{id}/files/{fileId}` | **Download a specific file (returns blob)** — ⚠️ No `/download` suffix |
| POST | `/submissions/{id}/confirm-score` | Faculty confirm score (faculty/admin) |

### Faculty (faculty/admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/faculty/review-queue` | Submissions with status=provisional or flagged |
| GET | `/faculty/dashboard` | KPI counts |
| GET | `/faculty/submissions/{id}/review` | Full submission for review (includes `files` array) |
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
- [x] `Results.tsx` (Student) — live final scores, AI feedback, check evidence accordion (all 4 skills)
- [x] `ResultsDatabase.tsx` (Student) — **FIXED (B2)** — now uses live API, scoped to database skill
- [x] `Overview.tsx` (Faculty) — live KPI cards + review queue table
- [x] `Review.tsx` (Faculty) — **FIXED (B7)** — full submission review + Submitted Files section with download buttons
- [x] `Rubrics.tsx` (Faculty) — rubric CRUD with live API, weight validation bar
- [x] `Analytics.tsx` (Faculty) — radar + bar charts, CSV export (live API)
- [x] `Exams.tsx` (Admin) — exam CRUD + activate/close/delete (live API)
- [x] `Audit.tsx` (Admin) — live audit log table (correct `/admin/audit-logs` URL confirmed)
- [x] `Users.tsx` (Admin) — user management CRUD with role filter tabs
- [x] `RoomAssignments.tsx` (Admin) — room assignments + CSV upload + Download Template button
- [x] `AppShell.tsx` — reads user from AuthContext (not mockData), shows real name/email
- [x] `constants.ts` — **NEW** — SMCC_LOGO and shared constants, decoupled from mockData

---

## 7. What Is NOT DONE ❌ — Remaining Work

### Priority 1 — Critical (breaks demo flow)

#### 7.1 ~~`ResultsDatabase.tsx` still uses mock data~~ ✅ FIXED (Session 2)
**Fixed in commit:** `b10e1cd`
**What was done:** Full rewrite using `submissionsApi.list()` + `gradingApi.getStatus()`. Removed `databaseResult` import. Page now shows live database skill result with score breakdown, AI feedback, and deterministic checks accordion. Falls back gracefully if no database submission exists yet.

#### 7.2 ~~Audit log endpoint mismatch~~ ✅ ALREADY FIXED (Session 1)
**Status:** `adminApi.getAuditLog()` in `services.ts` already calls `/admin/audit-logs` (plural). Confirmed correct. No change needed.

#### 7.3 Password reset email not sent
**File:** `server-backend/app/Http/Controllers/AuthController.php` — `forgotPassword()` method
**Problem:** The reset token is only `Log::info()`-ed to the Laravel log file. No email is sent. The `ForgotPassword.tsx` page already shows a dev note: *"During development, the reset token is printed in the Laravel server log."*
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

#### 7.7 ~~File download for faculty review~~ ✅ FIXED (Session 2)
**Fixed in commit:** `b10e1cd`
**What was done:** Added a "Submitted Files" section to `Review.tsx`. Each file shows its name, type, and size with a Download button. Clicking it fetches `GET /submissions/{id}/files/{fileId}` as a blob and triggers a browser save dialog. Loading state per file prevents double-clicks. The `getReview` endpoint already returns `submission.files` so no extra API call is needed.
**Important correction:** The handoff doc previously said the URL was `GET /submissions/{id}/files/{fileId}/download` — this was **wrong**. The actual backend route (confirmed in `api.php`) is `GET /submissions/{id}/files/{fileId}` with **no `/download` suffix**.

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
- `Review.tsx` — the side-by-side layout needs to stack on mobile (partially improved in Session 2 with `min-w-0` and `truncate` on file names)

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

| # | Bug | Location | Severity | Status |
|---|---|---|---|---|
| B1 | `adminApi.getAuditLog()` calls wrong URL (`/admin/audit-log` vs `/admin/audit-logs`) | `services.ts` | Medium | ✅ Fixed (Session 1) |
| B2 | `ResultsDatabase.tsx` uses hardcoded mock data | `pages/student/ResultsDatabase.tsx` | High | ✅ Fixed (Session 2) |
| B3 | Password reset token only logged, not emailed | `AuthController::forgotPassword()` | Medium | ✅ Fixed (Session 4) |
| B4 | Grading pipeline runs synchronously — can timeout on large files | `GradingController::startGrading()` | Medium | ✅ Fixed (Session 4) |
| B5 | `docker-compose.yml` VITE_API_URL set to `http://localhost:8000/api` — wrong for Docker networking | `docker-compose.yml` line ~frontend env | Low | ✅ Fixed (Session 4) |
| B6 | No queue worker in Docker Compose | `docker-compose.yml` | Low | ✅ Fixed (Session 4) |
| B7 | Faculty cannot download original submitted file from Review page | `Review.tsx` | Medium | ✅ Fixed (Session 2) |

---

## 9. Demo Credentials

| Role | Sign-in identifier | Password |
|---|---|---|
| **Student** | `2022-01438` | `student123` |
| **Faculty** | `rdelacruz@smccnasipit.edu.ph` | `faculty123` |
| **Admin** | `admin@smccnasipit.edu.ph` | `admin123` |

Additional seeded student records keep their institutional email for recovery. They require a linked room-assignment student number before they can sign in.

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

> **CORE PRIORITY:** Do NOT spend effort on 300-student scaling/concurrency until the core automated checking functionality across Word, Excel, Database, and Programming performs reliably and accurately in all environments.

1. **Verify & Perfect Automatic Checking for all 4 Skills:**
   - **Word (`.docx`):** Extract actual headings (`<w:pStyle w:val="Heading..."/>`), real paragraph counts, word count, and table structure. Ensure native PHP ZipArchive fallback parses real headings accurately even if `python-docx` is not installed on the host.
   - **Excel (`.xlsx`):** Implement native PHP ZipArchive fallback for XLSX to extract `<f>` formula tags (`SUM`, `AVERAGE`, `IF`, `VLOOKUP`), sheet names, and row counts from `xl/worksheets/sheet*.xml` so spreadsheet checking never returns 0 formulas when `openpyxl` is missing.
   - **Database (`.sql`):** Ensure SQL parser reliably validates syntax, extracts created tables (handling quotes/backticks/case-insensitivity), verifies foreign key constraints, and validates required data manipulation / SELECT queries.
   - **Programming (`.py`, `.java`, `.cpp`, `.js`):** Ensure Judge0 test suite execution evaluates test cases with input/output matching. Provide local execution fallback (e.g. `python -m py_compile` / local process runner) so programming checks still execute real tests if Judge0 sandbox is offline.
2. **End-to-End Test for Each Skill Area:**
   - Run a test submission with a real sample file for each of the 4 domains (Word document, Excel workbook with formulas, SQL schema/query script, Python/Java program with test cases).
   - Verify that deterministic checks pass/fail with exact, detailed feedback.
3. **Commit Current Working Changes:**
   - Check in the PDF generation suite (Assessment Sheet, Roster, Door Signage), rubric criteria test cases, room attendance, and starter files.
4. **Offline / Fallback Resilience:**
   - Verify that the pipeline degrades gracefully when Ollama or Judge0 is unavailable without crashing or blocking the faculty review queue.
5. **Only After 1-4 Are Verified & Perfect:** Proceed to concurrency, queue scaling, and 300-student load testing.

---

## 13. Session Change Log

### Session 1 — 2026-07-24 (Manus AI)
- Built the entire system from scratch: Laravel 11 backend, React frontend, Docker Compose stack
- Completed all 4 high-priority items and 3 medium-priority items
- Connected all frontend pages to live API (replaced mock data in most pages)
- Fixed AppShell to read from AuthContext instead of mockData
- Added OpenAPI 3.0 spec
- Wrote this AI_HANDOFF.md

### Session 2 — 2026-07-24 (Manus AI)
**Commit:** `b10e1cd` — *fix: resolve B1/B2/B7*

**Bug B1 (Audit log URL):** Verified already fixed in Session 1. `adminApi.getAuditLog()` in `services.ts` correctly calls `/admin/audit-logs` (plural). No change needed.

**Bug B2 (ResultsDatabase mock data):** Fully rewrote `client/src/pages/student/ResultsDatabase.tsx`.
- Removed `databaseResult` import from `@/lib/mockData`
- Now fetches live data: `submissionsApi.list()` to find the database skill submission, then `gradingApi.getStatus()` for full details
- Shows: score hero card, score breakdown (deterministic/AI/faculty), AI feedback with confidence, deterministic checks accordion
- Handles all states: loading, error, no submission yet, result found
- Added "View All Results" link back to `Results.tsx`

**Bug B7 (Faculty file download):** Added "Submitted Files" section to `client/src/pages/faculty/Review.tsx`.
- Corrected the URL: the actual route is `GET /submissions/{id}/files/{fileId}` — **no `/download` suffix** (the original handoff doc was wrong about this)
- `getReview` already returns `submission.files` array — no extra API call needed
- Each file shows: icon, original filename, file type, file size, Download button
- Download uses blob fetch + `URL.createObjectURL` + anchor click pattern (same as Analytics CSV export)
- Per-file loading state prevents double-clicks
- Shows success/error toast after each download

**Bonus — SMCC_LOGO decoupling:**
- Created `client/src/lib/constants.ts` with `SMCC_LOGO = "/images/smcc-logo.png"`
- Updated `Login.tsx`, `Register.tsx`, `ForgotPassword.tsx`, `ResetPassword.tsx` to import from `constants.ts` instead of `mockData.ts`
- `mockData.ts` is now fully decoupled from all production pages (only used for TypeScript type definitions that are no longer imported)

---

### Session 3 — 2026-07-24 (Manus AI + Codex)
**Commits:** `d82a3ca`, `4b68b95`, `65267a6`, `6989540`

**Context:** First real local test on developer's laptop (Windows, XAMPP, PHP artisan serve). Several issues surfaced during live testing that were not visible in sandbox-only development.

**Issue: Login stuck on "Signing in..." forever**
Root cause: The Axios response interceptor had a deadlock bug. When `/auth/login` returned 401 (wrong credentials), the interceptor tried to call `/auth/refresh` to get a new token. `/auth/refresh` also returned 401 (no token to refresh), which triggered the interceptor again — infinite loop. The login button stayed disabled forever because `setIsSubmitting(false)` was never reached.

Fix (Manus AI — `d82a3ca`, `4b68b95`):
- Added `PUBLIC_ROUTES` list to `client/src/api/client.ts`
- The 401 interceptor now skips auto-refresh for `/auth/login`, `/auth/refresh`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`

Fix (Codex — `65267a6`, merged in `6989540`):
- More robust version: also checks `storedToken` exists before attempting refresh
- Refresh call now uses bare `axios.post()` instead of the intercepted `api.post()` so a failed refresh cannot re-enter the interceptor
- Added guard: only redirect to `/` if not already on `/` (prevents redirect loop)
- Added `PUBLIC_AUTH_PATHS` array with same routes

**Issue: Umami analytics 404 on every page load**
Root cause: `client/index.html` had a hardcoded `<script src="%VITE_ANALYTICS_ENDPOINT%/umami">` tag. In local dev, `VITE_ANALYTICS_ENDPOINT` is not set, so the browser tried to load a literal `%VITE_...%` URL and logged a 404 on every page.

Fix (Manus AI — `4b68b95`): Removed the `<script>` tag from `index.html`, replaced with a comment.

Fix (Codex — `65267a6`): Moved analytics injection to `client/src/main.tsx` — dynamically creates the script tag only when both `VITE_ANALYTICS_ENDPOINT` and `VITE_ANALYTICS_WEBSITE_ID` env vars are set.

**Issue: Page reload logs user out**
Root cause: `AuthContext.tsx` `restoreSession()` called `removeToken()` on any error from `/api/auth/me`, including network timeouts. Since `php artisan serve` is single-threaded and slow (~500ms per request), the 10s timeout was occasionally hit, logging the user out.

Fix (Manus AI — `d82a3ca`): Changed catch block to only call `removeToken()` when `err.response.status === 401`. All other errors (timeout, network, 5xx) are silently ignored so the user stays logged in.

**Issue: Axios timeout too long**
Fix (Manus AI — `d82a3ca`): Reduced from 30s to 10s in `client/src/api/client.ts`.

**Other (Codex — `65267a6`):**
- `server-backend/app/Models/DeterministicCheck.php`: Reformatted `submission()` relationship method to multi-line style (cosmetic only)
- `client/.env.example`: Added `VITE_ANALYTICS_ENDPOINT` and `VITE_ANALYTICS_WEBSITE_ID` placeholder entries

**Local dev performance note:** `php artisan serve` is single-threaded. Almost every API call takes ~500ms because requests queue up one at a time. This is normal and expected — it will not be slow in production with Nginx + PHP-FPM. The frontend has been made resilient to this slowness.

**First successful end-to-end test confirmed:** Login → Admin dashboard → Faculty overview → Analytics all working locally.

---

### Session 4 — 2026-07-24 (Manus AI)

**Context:** Continued from Session 3. All original bugs B1–B7 are now resolved. This session fixed the remaining 4 open bugs and cleaned up TypeScript errors.

---

**Bug B3 — Password Reset Email (Fixed)**

Files changed:
- `server-backend/app/Mail/PasswordResetMail.php` — **NEW** Laravel Mailable class
- `server-backend/resources/views/emails/password-reset.blade.php` — **NEW** branded HTML email template (SMCC blue/gold theme)
- `server-backend/app/Http/Controllers/AuthController.php` — updated `forgotPassword()` to call `Mail::to()->send(new PasswordResetMail(...))`
- `server-backend/.env.example` — added 3 mail config options (log driver for dev, Mailtrap SMTP, Gmail/SendGrid for prod)

How it works:
- In local dev (`MAIL_MAILER=log`): email HTML is written to `storage/logs/laravel.log` — search for `Password reset token` in the log to find the link
- For real email: set `MAIL_MAILER=smtp` and fill in Mailtrap or Gmail credentials in `.env`
- The reset URL is built as `{FRONTEND_URL}/reset-password?token={token}` — `FRONTEND_URL` must be set in `.env`
- Mail errors are caught and logged silently — the API always returns success to prevent email enumeration

---

**TypeScript Error in `Overview.tsx` (Fixed)**

File changed: `client/src/pages/faculty/Overview.tsx`

Root cause: The component called `analyticsApi.getOverview()` which does not exist. The actual method is `analyticsApi.examOverview(id: number)` which requires an exam ID.

Fix:
- Added proper TypeScript interfaces (`ReviewItem`, `KpiData`) — removed all `any` types
- Now fetches `examsApi.list()` first, finds the active exam (falls back to first exam), then calls `analyticsApi.examOverview(activeExam.id)`
- Both fetches run in parallel with `Promise.all` for performance

Note: `RoomAssignments.tsx` and `Register.tsx` were checked — they are already type-safe. The only real TS error was in `Overview.tsx`.

---

**Bug B4 — Async Grading Pipeline (Fixed)**

Files changed:
- `server-backend/app/Jobs/ProcessGradingJob.php` — **NEW** Laravel Queue job
- `server-backend/app/Http/Controllers/GradingController.php` — updated `startGrading()` to dispatch the job

How it works:
- `POST /submissions/{id}/grade` now returns `202 Accepted` immediately instead of blocking for 30–120 seconds
- The full grading pipeline (deterministic checks → AI assessment → score) runs in `ProcessGradingJob` via the queue worker
- Job settings: `$tries = 3` (retries on failure), `$timeout = 300` (5 minutes for Ollama)
- On failure: `failed()` method sets `submission.status = 'grading_failed'` so the frontend can show an error state
- Double-dispatch protection: if status is already `checking/checked/ai_grading`, returns `409 Conflict`
- The frontend `Tracking.tsx` already polls `/grading/{id}/status` every 5 seconds — no frontend changes needed

**⚠️ Important for local dev:** The queue worker must be running for grading to work. Run this in a 3rd terminal:
```bash
cd server-backend
php artisan queue:work --tries=3 --timeout=300
```
Without this, submitted files will stay in `queued` status forever.

---

**Bug B5 + B6 — Docker Compose (Fixed)**

File changed: `docker-compose.yml`

B5 fix: Changed `VITE_API_URL` in the frontend service from `http://localhost:8000/api` to `http://backend:8000/api`. Inside Docker, containers cannot reach `localhost` of the host machine — they must use the Docker service name (`backend`) as the hostname.

B6 fix: Added a new `queue-worker` service that:
- Uses the same Docker image as `backend` (no separate Dockerfile needed)
- Overrides the default CMD to run `php artisan queue:work redis --sleep=3 --tries=3 --timeout=300 --max-time=3600`
- Has `restart: unless-stopped` so it auto-restarts if it crashes
- Shares the same `storage` volume mount as `backend` so it can access uploaded files
- Has all the same environment variables as `backend`

---

### Session 5 — 2026-09-05 (Antigravity)

**User Mandate (Explicit Project Priority):**
> **Do NOT focus on handling 300 students or large-scale concurrency yet.** The sole focus right now must be **core system functionality**: ensuring the automated checking engine across all four skill areas (**Word, Excel, Database, and Programming**) is 100% functional, deterministic, accurate, and performs reliably under any environment. Only when all four perform reliably will concurrency/scale be addressed.

**Summary of Features Built in Working Tree:**
1. **PDF Generation Suite (`barryvdh/laravel-dompdf`):**
   - `resources/views/pdf/assessment_sheet.blade.php`: Formal printable student assessment sheet with score breakdown, deterministic checks, and proctor signatures.
   - `resources/views/pdf/exam_roster.blade.php`: Proctor exam roster with attendance sign-in blocks.
   - `resources/views/pdf/room_door_signage.blade.php`: Door signage with room schedule, assigned students, and guidelines.
2. **Enhanced Rubric Criteria & Unit Test Cases:**
   - Migration `2026_08_30_000001_enhance_rubric_criteria_and_create_test_cases.php` + `TestCase` model.
   - Programming criteria now support test cases with input, expected output, hidden test flags, and points.
   - Rubric criteria now support explicit `rule_config` (required tables, foreign keys, required headings, formula lists, row count).
3. **Room Check-in & Seat Management:**
   - Migration `2026_08_30_000002_add_attendance_and_seat_to_room_assignments.php`.
   - Real-time check-in (`present`/`absent`/`pending`) and seat assignment (`PC-01`) on `RoomAssignments.tsx`.
4. **Starter Files & Score Release Notification:**
   - Starter template file downloads per skill in `Submit.tsx`.
   - `ScoreReleasedMail.php` and branded blade template for notifying students upon faculty score approval.
5. **Audited Automated Checkers & Discovered Host Dependencies:**
   - Discovered that host python environment does not have `python-docx` or `openpyxl` installed and external pip downloads fail when offline.
   - Identified requirement to provide robust native PHP ZipArchive XML parsers for Word (`word/document.xml`) and Excel (`xl/worksheets/sheet*.xml`) so checking works with 100% reliability even in offline or unconfigured Python environments.

---

*Last updated: 2026-09-05 by Antigravity (Session 5)*
*Repository: https://github.com/frenzelferrer/SARAS-PROTOYPE*

