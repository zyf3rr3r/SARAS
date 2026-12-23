# SARAS System and Manuscript Alignment Audit

> This audit records the October 2026 review. The team added Web Development on October 23. The [current institutional decisions](../requirements/INSTITUTIONAL_DECISIONS.md) preserve past records and exclude Web Development from new assessments. See the [current project status](../development/PHASE_STATUS.md) for subsequent work.

**Audit date:** 2026-10-10  
**Repository state reviewed:** branch `main`, commit `fe7c472`, including the current modified and untracked working-tree files  
**Scope:** React frontend, Laravel API, migrations, grading services/jobs, PDF templates, Docker deployment, tests, diagrams, and manuscript-facing ERD material  
**Change policy:** audit only. No application, schema, or workflow behavior was modified.

## 1. Executive verdict

At the time of this audit, SARAS did not meet the confirmed scope of Chapters 1 and 2 or the requirements for official assessment use.

The strongest implemented foundations are Laravel JWT authentication, role middleware, submission storage, deterministic-check records, local Ollama and Judge0 service integrations, Proctor review screens, room/seat/proctor assignment, configurable exams, result-PDF generation, and descriptive analytics. However, several current behaviors can turn incomplete, provisional, simulated, or historically unrelated records into official-looking results.

The release blockers are:

1. A single released competency makes the overall result appear released, enables the student PDF, and produces a composite from only the available scores.
2. The bulk release action is not scoped to a Revalida cycle or exam and can release every score ever recorded for a student. Administrators are also authorized to confirm/release academic scores.
3. Student-facing pages contain fabricated score fallbacks and a complete mock database result that is shown when real data is absent or the API fails.
4. Failed or unavailable AI/Judge0 processing can generate heuristic scores instead of remaining pending for retry or Proctor review.

### Status summary

| Area | Current status | Alignment verdict |
|---|---|---|
| Individual Revalida Result PDF | Partially Implemented | Functional, but release/completeness and official-claim controls are unsafe |
| Four approved competencies | Partially Implemented | Four exist, but a fifth Web Development competency is fully implemented |
| Upload rules | Partially Implemented | UI says 20 MB; API permits 50 MB and extra formats |
| Attendance exclusion | Implemented (out of scope) | Must be removed/disabled without removing room/seat logistics |
| Programs, years, semester, sessions | Partially Implemented | Years/schedules exist; program and semester modeling is missing and BSIT/2026 is hard-coded |
| Thresholds and retakes | Partially Implemented | Classifications exist, but policies are hard-coded, inconsistent, and unapproved |
| Authentication and registration | Partially Implemented | Backend RBAC exists; frontend demo role fallback and public identity lookup are unsafe |
| Rubrics and evaluation | Partially Implemented | CRUD and override exist; criterion-level AI, immutable versions, and robust audit history do not |
| AI and sandboxing | Partially Implemented | Ollama/Judge0 are real integrations; failure handling, output validation, SQL isolation, and deployment controls are inadequate |
| Analytics and reports | Partially Implemented | Real queries exist, but include provisional/partial data and some student pages inject mock results |
| Database and ERD | Partially Implemented | Actual MySQL schema differs materially from Figure 10 and its narrative |
| Interface consistency | Partially Implemented | Branding is coherent; terminology, years, roles, statuses, and data-integrity messages are not |

### Severity count

- **P0 blocking:** 4
- **P1 major:** 14
- **P2 minor:** 4
- **P3 polish:** 0

The P0 and P1 items should be resolved before the figures or manuscript make claims about official result integrity, production security, or complete institutional coverage.

## 2. Priority findings

### P0-1 — Incomplete results can become an official overall result and PDF

- **Actual implementation:** `ResultPdfController::getSummary()` marks the overall result released when *any* competency is released (`$allReleased || $anyReleased`) and averages only non-null scores. `downloadPdf()` permits a student download when any score is released, again averages only available scores, assigns a standing, and labels the document `VALIDATED & RELEASED`.
- **Evidence:** `server-backend/app/Http/Controllers/ResultPdfController.php:67-128`, `:179-190`, `:193-285`; `server-backend/resources/views/pdf/individual_result.blade.php:261-337`.
- **Status:** Partially Implemented.
- **Conflict:** Violates the confirmed rule that incomplete evaluations must not produce a misleading score/standing or downloadable official result.
- **Technical action:** Introduce one authoritative completion predicate scoped to student + cycle + exam/assignment. Require every assigned competency to have a non-null Proctor-confirmed score, `is_released = true`, and an authorized release record before exposing an overall score, standing, or PDF. Return an explicit `incomplete` state otherwise. Compute the composite only after completeness succeeds.
- **Decision:** System must change. SMCC/CCIS must confirm the exact composition/weighting policy if it is not a simple average.
- **Dependencies/risks:** Requires an authoritative assignment model; current `student_revalida_assignments` only links a student to a cycle. Changing the predicate will hide currently visible partial results and alter dashboard/analytics counts.

### P0-2 — Academic release is over-broad and assigned to the wrong authority

- **Actual implementation:** `releaseResults()` permits `proctor` and `admin`, loads every submission for the student without cycle/exam filtering, and sets all available final scores to confirmed/released. Proctor review defaults `release_result` to true. The generic confirmation endpoint is also available to Proctors and Administrators and can confirm the AI score without a supplied human score.
- **Evidence:** `server-backend/app/Http/Controllers/ResultPdfController.php:323-366`; `server-backend/app/Http/Controllers/FacultyController.php:54-97`; `server-backend/app/Http/Controllers/GradingController.php:232-257`; `server-backend/routes/api.php:66-70`, `:105-107`, `:123-130`.
- **Status:** Implemented, but incorrect.
- **Conflict:** Administrators must not make final academic scoring decisions; releases must be scoped and intentional; all required competencies should be complete first.
- **Technical action:** Restrict academic confirm/override/release routes to authorized Proctor Evaluators, require roster and exact assessment-scope authorization, separate “confirm competency” from “release complete result,” default release to false, validate completeness in a transaction, and make release idempotent. Add explicit cycle/exam IDs to commands and audit records.
- **Decision:** System must change. Institutional confirmation is required for whether a second approver or program chair is needed.
- **Dependencies/risks:** Existing clients call these routes without scope IDs; historical records need a migration/backfill policy; changing release defaults affects Proctor workflow.

### P0-3 — Student UI fabricates official-looking results

- **Actual implementation:** `Results.tsx` falls back to score `88` in detail calculations, renders the official PDF control and “Official Record Validated” regardless of summary readiness, and can classify an empty average of zero as “Retake Required.” `ResultsDatabase.tsx` injects a fully confirmed score of 88 and AI assessment whenever the database submission is absent or the API fails, then labels it “Official Final Score” and “Certified.”
- **Evidence:** `client/src/pages/student/Results.tsx:129`, `:467-468`, `:893-909`, `:948-1009`; `client/src/pages/student/ResultsDatabase.tsx:63-125`, `:222-243`.
- **Status:** Mock/Placeholder behavior is active in production paths.
- **Conflict:** Directly violates the prohibition on fabricated evaluation results and misleading incomplete standing.
- **Technical action:** Delete runtime score defaults and mock fallbacks from authenticated result routes. Use explicit loading, unavailable, incomplete, pending-Proctor, confirmed-not-released, and released states. Render official claims/download controls only from the authoritative release response.
- **Decision:** System must change; manuscript figures must be recaptured after correction.
- **Dependencies/risks:** Demo presentations that rely on automatic sample data will need an explicitly labeled development/demo dataset or Storybook-style fixture outside production routes.

### P0-4 — AI and execution failures can receive invented passing scores

- **Actual implementation:** Ollama parse/failure paths default to score 70; grading controllers/jobs replace unavailable AI with a heuristic score based on passed checks. Judge0 offline fallback runs syntax checks locally and the grading decision treats any passed test—including that syntax-only fallback—as execution success. The result is written to `final_scores.final_score` with provisional status.
- **Evidence:** `server-backend/app/Services/OllamaService.php:179-195`, `:234-247`; `server-backend/app/Http/Controllers/GradingController.php:98-164`, `:400-406`, `:622-637`; `server-backend/app/Jobs/ProcessGradingJob.php:90-132`, `:299-305`, `:455-470`; `server-backend/app/Services/Judge0Service.php:47-88`, `:222-255`.
- **Status:** Implemented, but incorrect.
- **Conflict:** Failed AI must remain pending/retryable and must never receive an invented score. Syntax-only validation is not successful code execution.
- **Technical action:** Replace numeric fallbacks with typed failure states (`ai_unavailable`, `execution_unavailable`, `needs_manual_review`), preserve extracted evidence, queue controlled retries, and block score generation until evidence is valid. Distinguish syntax validation from test execution in the schema and scoring logic.
- **Decision:** System must change. SMCC/CCIS must approve the AI-assisted decision protocol and any deterministic-to-rubric score mapping.
- **Dependencies/risks:** Dashboards and queues currently expect a numeric provisional score; retry and manual-review queues must be added before removing fallbacks.

## 3. Required area-by-area audit

### 3.1 Individual Revalida Result PDF

- **Implementation/modules:** `ResultPdfController`, `resources/views/pdf/individual_result.blade.php`, `resultsApi`, Student Results, Proctor Roster/Review.
- **Status:** Partially Implemented.
- **What works:** A dedicated PDF exists; it carries student, exam, room/seat, scores, feedback, Proctor, dates, and a reference number. Student ownership and Proctor roster checks exist.
- **Conflicts:** Any released competency unlocks the complete PDF; partial scores are averaged; missing values get current dates and hard-coded personnel/context; the template calls itself an “Official Academic Certification” and later “certificate”; BSIT is hard-coded; threshold 75 and standing are unapproved; feedback can fall back to AI; an audit row is created before rendering succeeds.
- **Action:** Apply the P0 completion/release predicate; remove every fallback that makes a missing institutional fact look real; replace certificate language with “Individual Revalida Result” or “Official Assessment Result”; include only approved Proctor feedback; record `requested`, `generated`, `downloaded`, and `failed` accurately after each outcome; store document hash/reference and exact score/rubric snapshot if long-term verifiability is required.
- **Decision owner:** System change. Institutional approval for signatures, validation wording, time zone, retention, document hash/serial policy, and score/standing policy.
- **Dependencies/regression risks:** PDF tests, historical record policy, exact program/semester model, authorization matrix, and timezone configuration.

### 3.2 Unsupported Web Development competency

- **Implementation/modules:** Web Development is not a dormant label. It is created by seeders/controllers, selectable in admin and student flows, has rubric templates and deterministic parsers, accepts HTML/CSS/JS/PHP/SQL/images/ZIP, and is evaluated in `GradingController`.
- **Evidence:** `server-backend/database/seeders/SarasSeeder.php:186-223`, `:411-454`; `server-backend/app/Http/Controllers/ExamController.php:160-170`, `:336-357`; `server-backend/app/Http/Controllers/SubmissionController.php:29-40`, `:80-99`; `server-backend/app/Services/FileParserService.php:238-390`; `client/src/lib/revalida-curriculum.ts:100-111`, `:217`; `client/src/pages/admin/Exams.tsx`; `client/src/pages/faculty/Rubrics.tsx`; `client/src/pages/student/Submit.tsx`.
- **Status:** Implemented.
- **Conflict:** Approved scope contains only Word Processing, Spreadsheet, Database, and Programming.
- **Action:** Deactivate it through an explicit feature/scope flag and prevent creation/assignment/upload in official cycles. Preserve existing rows read-only until a data inventory determines whether they are disposable test data. Then remove API enum support, curriculum mappings, templates, parsers, UI routes, seed data, and diagram references in a staged migration.
- **Decision owner:** System must change unless SMCC/CCIS explicitly approves a manuscript scope change. No such change should be inferred.
- **Dependencies/regression risks:** Existing exams, rubric criteria/test cases, submissions, analytics filters, file parsers, and figures 15/16/20/21.

### 3.3 Attendance/check-in exclusion

- **Implementation/modules:** Attendance is stored on `room_assignments`, exposed through Admin and Proctor check-in endpoints, displayed in room assignment/roster pages, included in PDFs/OpenAPI, and recorded in audit actions.
- **Evidence:** `server-backend/database/migrations/2026_08_30_000002_add_attendance_and_seat_to_room_assignments.php`; `server-backend/app/Http/Controllers/RoomAssignmentController.php`; `server-backend/routes/api.php:156`, `:183`; `client/src/pages/admin/RoomAssignments.tsx`; `client/src/pages/proctor/Roster.tsx`; `server-backend/resources/views/pdf/room_door_signage.blade.php`; `server-backend/public/api-docs/openapi.yaml`.
- **Status:** Implemented (out of scope).
- **Conflict:** Attendance verification/monitoring is expressly excluded.
- **Action:** First remove/disable UI actions, API mutations, export columns, PDF fields, OpenAPI operations, and new attendance audit actions. Then migrate away only `attendance_status`; retain `room_assignments`, room, seat number, exam, student, Proctor, date, and time slot. Preserve historical audit records instead of deleting them.
- **Decision owner:** System must change; manuscript figures 19, 24, and 25 must be replaced.
- **Dependencies/regression risks:** `seat_number` shares the same migration as attendance and must not be dropped accidentally. Roster statistics and CSV imports/exports must be retested.

The separate `active_assessment_sessions` feature tracks heartbeat, IP address, user agent, and concurrent access. It is a security/session-control mechanism rather than attendance, but it is explicitly described as “monitoring” in code and exposes active sessions to staff. **Institutional confirmation is required** on whether that telemetry is permitted under the no-monitoring requirement, along with retention, notice, and least-privilege rules. The route `assessment-sessions/{id}/terminate` also targets a controller method that does not exist.

### 3.4 Programs, years, semesters, sessions, and logistics

- **Implementation/modules:** Exams have year level, track, dates/deadlines, skills, rooms, seats, time slots, Proctors, and a Revalida cycle. Admin screens can configure these elements and import rosters.
- **Status:** Partially Implemented.
- **Conflicts/gaps:** There is no normalized academic program field/entity and no semester field. UI and PDFs assume BSIT; options are BSIT 1-4 only. Seed data and fallbacks use 2026/2026-2027, not second semester AY 2027-2028. A student-cycle assignment does not identify the exact exam/session or required competencies. Result lookup selects the first active exam in a cycle, which is ambiguous once multiple programs/sessions exist.
- **Evidence:** `server-backend/database/migrations/2026_07_23_152810_create_exams_table.php`; `2026_10_06_000001_enhance_exams_and_skills_for_year_levels.php`; `2026_10_07_014327_create_revalida_cycles_table.php`; `2026_10_07_014328_create_student_revalida_assignments_table.php`; `client/src/pages/admin/Exams.tsx:675-678`; `server-backend/database/seeders/RevalidaCycleSeeder.php`; PDF templates and result pages.
- **Action:** Model controlled programs (`BSIT`, `BSCS`, `BSIS`, `BLIS`), year 1-4, academic year, semester, exam session, assigned competency set, and authoritative student assessment assignment. Make all result/report queries use that assignment rather than `first()` active exam. Seed 2027-2028 only as approved test/config data, not as a fallback that masks missing records.
- **Decision owner:** System must change. Institution must confirm naming, program ownership, semester/session rules, and whether every program/year receives all four competencies or an assigned subset.
- **Dependencies/regression risks:** Registration roster, CSV formats, exam creation, result release, analytics grouping, PDFs, historical data backfill, and unique constraints.

### 3.5 Upload scope and file handling

- **Implementation/modules:** Student UI states 20 MB, but Laravel validation uses `max:51200` (50 MB). Accepted server formats include DOC, XLS, CSV, DB/SQLite, C++, C#, JavaScript, TypeScript, and ZIP in addition to the confirmed formats.
- **Evidence:** `client/src/pages/student/Submit.tsx:101`; `server-backend/app/Http/Controllers/SubmissionController.php:29-40`, `:80-99`; `client/src/lib/revalida-curriculum.ts:75-111`.
- **Status:** Partially Implemented.
- **Conflict:** Official formats are `.docx`, `.xlsx`, `.sql`, and one `.py`, `.java`, or `.c` file; intended limit is 20 MB per file.
- **Action:** Enforce 20 MB in API, reverse proxy, UI, tests, and OpenAPI after a representative-file performance check. Allowlist exact extensions plus MIME/magic validation. Reject archives and multiple source files for Programming. Add malware/quarantine handling appropriate to the school server.
- **Decision owner:** System change; technical verification and institutional security approval required.
- **Dependencies/regression risks:** Existing sample data/tests and web-development ZIP support; nginx currently permits 100 MB.

### 3.6 Scoring thresholds, composite, and retakes

- **Implementation/modules:** Passing 75 is hard-coded across controllers, jobs, charts, dashboard, PDFs, and email. “Advanced” uses 90 in result flows while “Exemplary” uses 85 in analytics/assessment sheets. Composite score is generally an unweighted average of whichever scores are present. No dedicated retake workflow or attempt model is present.
- **Status:** Partially Implemented.
- **Conflict:** Academic thresholds, labels, composition, and retake rules are not confirmed and must not be invented. Current values are internally inconsistent.
- **Action:** Until approval, show neutral numeric scores/statuses only. After approval, centralize a versioned assessment policy tied to the cycle/exam and store the policy version with released results. Model retake attempts without overwriting the original submission/result.
- **Decision owner:** Institutional confirmation first, then system change and manuscript update.
- **Dependencies/regression risks:** Historical results may change category if interpreted under a new policy; emails, charts, exports, PDF wording, and analytics all consume these constants.

### 3.7 Authentication, registration, and recovery

- **Implementation/modules:** Backend login returns roles from persisted accounts and middleware protects role groups. Proctor roster scoping exists. Registration looks up a roster assignment by student number. Password reset responds generically.
- **Status:** Partially Implemented.
- **Major conflicts:**
  - Frontend contains hard-coded Student/Proctor/Admin credentials and, on any login error, creates a local `demo-token-*` and trusts cached user role data. Quick-access buttons are always rendered, not environment-gated.
  - The unauthenticated student lookup returns name, exam, section, room, time slot, and instructor from only a guessed student ID; registration does not establish independent control of the identity.
  - Password reset tokens/URLs are written to application logs.
- **Evidence:** `client/src/contexts/AuthContext.tsx:29-50`, `:62-72`, `:96-120`; `client/src/pages/LoginRedesign.tsx:169-197`; `server-backend/routes/api.php:28`; `server-backend/app/Http/Controllers/AuthController.php:31-58`, `:144-178`, `:189-211`.
- **Action:** Remove demo fallback from production builds; if retained for demos, compile it only under an explicit local-only flag and label it. Always validate stored sessions with `/me`. Replace public identity lookup with institution-approved enrollment verification, rate limiting, generic responses, and minimal disclosure. Never log raw reset tokens. Add brute-force/rate-limit and security-event tests.
- **Decision owner:** System must change; institution must choose the identity-proofing method.
- **Dependencies/regression risks:** Current demos and self-registration flow; removing lookup may require registrar-provisioned accounts or one-time codes.

### 3.8 Official rubrics and evaluation workflow

- **Implementation/modules:** Rubric/criterion/test-case CRUD exists; criteria have weights, maximum points, rule configuration, and test cases. Proctors can inspect deterministic/AI results, enter scores/feedback, override, confirm, and release.
- **Status:** Partially Implemented.
- **Gaps/conflicts:**
  - Rubric `version` defaults to 1 but edits do not create immutable versions or attach a rubric snapshot to a submission/result.
  - Bulk criterion replacement deletes and recreates criteria/test cases without a transaction.
  - The Ollama service is called with empty criteria arrays, so the purported AI evaluation is not actually criterion-level/rubric-aligned.
  - `rubric_breakdown` exists in schema but current grading writes no criterion-level breakdown; `rubric_score` is not authoritatively calculated.
  - Proctor override is one aggregate score, not a criterion-level decision.
  - One-to-one relations for AI/final scores are not enforced by unique database constraints.
- **Evidence:** `server-backend/app/Http/Controllers/RubricController.php:23-78`, `:227-256`; `server-backend/app/Services/OllamaService.php:234-247`; grading controller/job; migrations for rubrics, AI assessments, and final scores.
- **Action:** Implement immutable rubric versions and a submission-time version/snapshot reference; transactionally update drafts; pass validated rubric criteria/evidence to AI; schema-validate bounded criterion outputs; calculate rubric totals deterministically; allow criterion-level Proctor decisions; enforce unique score/assessment relations and optimistic locking.
- **Decision owner:** System must change; institution must approve rubric content/reference requirements and who may publish versions.
- **Dependencies/regression risks:** Existing rubrics and scores cannot be reliably reconstructed against a historical version; migration needs a legacy-version strategy.

### 3.9 AI provider, evidence, execution isolation, privacy, and failure handling

- **Implementation/modules:** Ollama is configured as a local service; model mapping uses Llama 3.1/Qwen variants. Judge0 is a real HTTP integration and is included in Docker Compose. DOCX/XLSX/SQL/source parsers generate evidence. Programming tests can execute in Judge0.
- **Status:** Partially Implemented.
- **Conflicts/gaps:**
  - AI JSON is extracted with a permissive regex and lacks strict schema/range/criterion validation.
  - Failure paths invent scores as described in P0-4.
  - SQL assessment is static parsing; no isolated SQL database execution is implemented.
  - When Judge0 is unavailable, local host toolchains parse/compile untrusted source; Web PHP files are passed to `php -l` on the application host.
  - Judge0 submissions do not set explicit per-request CPU, memory, process, or output limits in application code.
  - The grading endpoint invokes `ProcessGradingJob` with `dispatchSync()`, catches the exception, and still returns a 202 “queued” response. This defeats the stated asynchronous queue design and can report work as queued after an immediate failure.
  - Docker publishes MySQL, Redis, Ollama, Judge0, and backend ports to the host; default database/Judge0/Reverb secrets are present and APP_KEY/JWT_SECRET can be blank. This is not a hardened school-server topology.
  - No documented retention/redaction/privacy approval governs submission content sent to AI/execution services.
- **Evidence:** `OllamaService.php`; `Judge0Service.php`; `FileParserService.php`; `docker-compose.yml:39-69`, `:172-251`; `config/services.php:31-34`.
- **Action:** Fail closed to pending/manual review; validate AI output against a strict schema; add isolated disposable SQL containers/databases if SQL execution is approved; never run student artifacts through host executables; set resource/network limits and egress restrictions; keep Ollama/Judge0/database/Redis on internal networks only; require non-default secrets and TLS; document data flow, retention, and authorization.
- **Decision owner:** System and deployment must change; institutional privacy/security authorization required.
- **Dependencies/regression risks:** Infrastructure capacity, queue timing, model availability, sandbox images, and offline behavior.

### 3.10 Analytics and reports

- **Implementation/modules:** Analytics queries the database for average scores, categories, per-skill results, AI/Proctor differences, and CSV exports. It is descriptive rather than predictive.
- **Status:** Partially Implemented.
- **Conflicts/gaps:** Aggregates use any non-null final score, including provisional/unreleased scores. Composite roster export averages partial competency sets and can classify them as passed. Thresholds are hard-coded. `ResultsDatabase` shows mock verified results on API failure. Some admin screens also fall back to mock rows without a strong demo boundary.
- **Evidence:** `server-backend/app/Http/Controllers/AnalyticsController.php:20-45`, `:220-260`; `client/src/pages/student/ResultsDatabase.tsx:63-125`; `client/src/lib/mockData.ts`.
- **Action:** Define separate operational metrics and official released-outcome metrics. Official metrics must use complete, confirmed, released records scoped to cycle/program/year/session and a policy version. Never substitute mock records on authenticated production routes. Label AI/Proctor divergence as a quality-control metric, not a student-performance prediction.
- **Decision owner:** System change; manuscript should describe only metrics actually implemented and authorized.
- **Dependencies/regression risks:** Corrected filters will reduce counts/averages; figures and sample datasets must be regenerated.

### 3.11 Database schema and Figure 10 ERD

- **Implementation/modules:** Actual application persistence is Laravel/MySQL 8 (SQLite in tests), with users, roles, rooms, instructors, exams/skills, rubrics/criteria/test cases, submissions/files, deterministic checks, AI assessments, final scores, audit logs, room assignments, Revalida cycles, student-cycle assignments, and active assessment sessions.
- **Status:** Partially Implemented; manuscript/diagram is outdated and partly fictional.
- **Material mismatches:**
  - `SARAS_DATABASE_DESIGN_ERD.md` states PostgreSQL 16, while deployment uses MySQL 8.
  - Figure 10/document includes `score_audit_logs`, `revalida_certificates`, and five materialized reporting views that have no migrations or implementation.
  - It retains attendance and a room-attendance view, contrary to confirmed scope.
  - It omits new Revalida cycle, student assignment, active session, release, and Proctor-link fields.
  - The `roles` table is not used by application authorization; `users.role` is authoritative.
  - `submissions` has no attempt/uniqueness constraint; `ai_assessments` and `final_scores` lack unique `submission_id` constraints despite `hasOne` models.
  - `audit_logs` has `old_values/new_values`, but most score/release calls do not populate them. Controllers pass `details`, which is absent from both the table and `$fillable`, so that explanatory text is silently discarded.
- **Evidence:** migrations; `SARAS_DATABASE_DESIGN_ERD.md:4-21`, `:115-124`, `:247-323`; `saras-erd-fig10.svg:378`, `:834-1080`; `server-backend/app/Models/AuditLog.php`.
- **Action:** Treat migrations as the current source of truth, then design the approved target schema. Update Figure 10 to MySQL and implemented entities only; remove certificates/materialized views unless genuinely built; remove attendance; add program/semester/session/assignment/rubric-version/release/audit relationships; add missing constraints and indexes through additive migrations.
- **Decision owner:** Both manuscript and system must change. The manuscript should not claim unimplemented guarantees.
- **Dependencies/regression risks:** Constraint additions require duplicate detection/cleanup; ERD regeneration must follow, not precede, the approved schema design.

### 3.12 Interface terminology, state, and role consistency

- **Implementation/modules:** Student, Proctor, and Administrator shells are responsive in broad layout and use recognizable SARAS/SMCC branding and shared components.
- **Status:** Partially Implemented.
- **Conflicts/gaps:** Certificate/certification wording remains in Student Results, Dashboard, Proctor Review/Roster, and the PDF. BSIT/2026/Midyear fallbacks conflict with the confirmed coverage. “Official/Certified/Validated” is rendered without authoritative release state in several views. “Faculty” persists in controller/database field names while the official role is Proctor Evaluator. Admin pages expose academic confirmation paths. The active session feature uses monitoring language.
- **Action:** Establish a shared terminology/state dictionary and render copy from typed server states. Replace certificate wording, eliminate stale academic fallbacks, label provisional AI clearly, and use role names consistently in user-facing copy. Internal legacy columns can be migrated separately if renaming creates excessive risk.
- **Decision owner:** System and manuscript figures must change; institutional confirmation for formal titles/signature claims.
- **Dependencies/regression risks:** Email/PDF/OpenAPI/test snapshots and figure numbering.

### 3.13 Other expressly excluded functionality

- **Predictive analytics:** Not Implemented (aligned). Current analytics are descriptive, although their source filters must be corrected as described above.
- **Oversized in-system document/code editors:** Not Implemented (aligned). The assessed workflow is file upload rather than browser authoring; no Monaco/CodeMirror-class editor dependency was found.
- **Separate completion/passing certificate entity:** Not Implemented in migrations (aligned), but the Individual Result UI/template is repeatedly mislabeled as a certificate and the manuscript ERD invents `revalida_certificates`. Correct the labels and ERD; do not build a certificate feature.
- **Decision owner:** System/manuscript terminology correction only; retain these exclusions unless scope is formally amended.

## 4. Additional major engineering findings

### P1 — Production frontend API URL is built incorrectly for a school-server deployment

`Dockerfile.frontend` compiles `VITE_API_URL` with a default of `http://localhost:8000/api`. Compose sets `VITE_API_URL=http://backend:8000/api` only as a runtime environment value and does not pass a build argument. Vite variables are normally embedded at build time. On a remote school server, `localhost` in the browser refers to the student's workstation, while `backend` is an internal Docker hostname. Build the frontend with a relative `/api` and use nginx as the same-origin gateway, or pass an approved public origin at build time.

### P1 — Container topology is not production hardened

MySQL (3306), Redis (6379), Ollama (11434), Judge0 (2358), and Laravel (8000) are all published to the host. Use internal-only networks for non-public services, expose only the reverse proxy, require secrets, configure TLS, and add backup/restore, monitoring, patching, and authorization procedures. Current `docker compose ps -a` also reports blank APP_KEY/JWT_SECRET and no running Docker engine.

### P1 — Audit integrity is insufficient for official academic records

Audit actions exist, but missing context, old/new values, exact scope, outcome status, and durable rubric/policy references prevent reliable reconstruction. PDF access is logged before successful generation, so failures can appear as downloads. Add an append-only event design, immutable identifiers, transaction/outbox behavior for score changes, and retention/access controls.

### P1 — Active assessment termination route is broken

`routes/api.php` registers `AssessmentSessionController::terminate`, but the controller has no such method. This should be removed or implemented only after the monitoring/session policy is approved.

## 5. Safe removal/deactivation sequence

1. Freeze official release/PDF access and remove production mock/demo fallbacks.
2. Introduce authoritative assessment scope and result-state rules with tests.
3. Correct Proctor-only scoring/release authorization and auditable transactions.
4. Change AI/Judge0 failure behavior to pending/manual review.
5. Feature-disable Web Development and attendance at API/UI boundaries.
6. Inventory affected Web Development and attendance records; preserve them read-only until retention is decided.
7. Add program/year/semester/session/competency assignment modeling and migrate official cohorts.
8. Enforce file format/size rules and sandbox isolation.
9. Update analytics, PDFs, emails, OpenAPI, diagrams, and manuscript figures against the corrected domain model.
10. Only then drop obsolete columns/code through reversible migrations.

This sequence avoids deleting working data before dependencies are known and protects room/seat/proctor logistics from the attendance removal.

## 6. Required institutional decisions

The following must not be invented in code or prose:

1. Passing, exemplary/advanced, conditional, and retake thresholds and labels.
2. Composite formula and whether all four competencies or assigned subsets apply per program/year.
3. Retake eligibility, scheduling, attempt history, and which result remains official.
4. Authorized Proctor/second-approver roles and whether any Administrator may only witness, never score.
5. Signature/title wording and whether digital or printed signatures are permitted.
6. AI provider/model approval, data retention, prompt logging, redaction, and human-review protocol.
7. Judge0/SQL sandbox security baseline and school-server network authorization.
8. Whether concurrent-session IP/device telemetry is allowed under the no-monitoring rule.
9. Student account identity-proofing and registrar data integration.
10. Official program/semester/session naming for AY 2027-2028 second semester.

## 7. Verification performed

### Static and syntax checks

| Check | Result |
|---|---|
| PHP syntax over `app`, `routes`, and migrations | **Pass:** 78 files, 0 syntax failures |
| TypeScript `tsc --noEmit` | **Fail:** 257 error lines across 41 files, dominated by Radix/React prop typing plus page-level errors |
| Vite production build | **Blocked:** `EPERM` resolving `client/index.html` before any module transform |
| Laravel PHPUnit | **Blocked:** PHP cannot open `server-backend/vendor/autoload.php` in this environment |
| Docker runtime | **Unavailable:** Docker Desktop engine is not running; compose also warns APP_KEY/JWT_SECRET are blank |
| Existing automated coverage search | No tests found for result completeness/release, Individual Result PDF, rubric versioning, attendance removal, program/semester scoping, or AI failure-to-pending behavior |

### Reproducible commands

```powershell
# PHP syntax
Get-ChildItem server-backend/app,server-backend/routes,server-backend/database/migrations -Recurse -Filter *.php |
  ForEach-Object { php -l $_.FullName }

# Frontend type safety
.\node_modules\.bin\tsc.cmd --noEmit

# Frontend build
.\node_modules\.bin\vite.cmd build

# Backend tests (currently blocked by autoload readability)
Set-Location server-backend
php artisan test

# Runtime inventory (currently blocked because Docker is stopped)
docker compose ps -a
```

### High-value regression tests to add first

1. Student cannot see a numeric overall score, standing, official badge, or PDF until every assigned competency is Proctor-confirmed and the complete result is released.
2. A release for cycle/exam A never mutates records in B; an Administrator receives 403 on academic score/release endpoints.
3. AI/Judge0 timeout or invalid JSON leaves the assessment pending/manual-review with no numeric score.
4. Missing API data never creates mock or default scores in a production build.
5. Exactly `.docx`, `.xlsx`, `.sql`, or one `.py/.java/.c` file at or below 20 MB is accepted for the corresponding competency.
6. Attendance endpoints/fields are absent while room, seat, schedule, student, and Proctor assignments still work.
7. BSIT/BSCS/BSIS/BLIS years 1-4 can be scoped to AY 2027-2028 second semester without cross-program result leakage.
8. Released PDF contains the exact approved score/rubric/policy snapshot and records success/failure/download accurately.

### Screenshot limitation

No new live UI screenshots were captured because the Docker stack is unavailable and the local Vite build is blocked by a filesystem `EPERM` before rendering. The screenshot behavior described in the request is reproduced directly by the source paths identified above: empty/partial data is converted into zero/default scores, a retake standing, official badges, and an enabled certificate-labeled download control.

## 8. Manuscript and figure corrections

- **Figure 10:** Redraw from the approved target MySQL schema; remove certificate, attendance, nonexistent audit table, and nonexistent materialized views; add the implemented/approved cycle, assignment, release, rubric-version, and audit relationships.
- **Figure 11:** Remove production demo quick access and represent account-derived roles only.
- **Figures 15, 16, 20, 21:** Remove Web Development/Full-Stack and unsupported file formats unless scope is formally amended.
- **Figure 17:** Recapture only after explicit incomplete/pending/confirmed/released states and PDF gating are implemented.
- **Figures 19, 24, 25:** Remove attendance/check-in/absence and related audit events while retaining roster and room/seat/proctor logistics.
- **Figure 23:** Show all four programs, years 1-4, and configurable second-semester AY 2027-2028 sessions rather than BSIT/2026 fallbacks.
- **Chapters 1 and 2:** Describe AI as provisional assistance, not an autonomous final grader; describe Judge0 only for approved programming execution; do not claim isolated SQL execution, immutable rubric history, materialized views, or complete audit reconstruction until implemented.
- **Report terminology:** Use “Individual Revalida Result” or “Official Assessment Result,” never a completion/passing certificate.

## 9. UI quality appendix (Impeccable audit)

### Implementation integrity verdict

**Fail for official-use integrity.** The visual system is recognizably SARAS, but multiple production routes render fabricated or unsupported academic content, so the interface does not reliably express the true system state.

### Audit health score

| # | Dimension | Score | Key finding |
|---|---:|---:|---|
| 1 | Accessibility | 2/4 | Responsive components exist, but tiny text and sub-44px controls are frequent; no rendered keyboard/contrast pass was possible |
| 2 | Performance | 2/4 | No obvious systemic layout-thrash finding, but the build is not currently verifiable and full bundles could not be measured |
| 3 | Responsive Design | 3/4 | Broad mobile breakpoints/tables are present; compact controls/text remain a risk |
| 4 | Theming | 1/4 | Extensive literal hex colors and inconsistent token use |
| 5 | Implementation Integrity | 0/4 | Fabricated official results, certificate terminology, unsupported competency, and stale institutional context |
| **Total** |  | **8/20 — Poor** | Major integrity and system-level corrections required |

The deterministic Impeccable detector reported 58 advisory findings: 53 off-ramp font sizes, 4 colors outside the documented palette, and 1 font inconsistency. The largest concentration is `client/src/pages/student/Dashboard.tsx` (34 findings). These are lower priority than grading/release correctness but show design-system drift.

### Positive UI findings

- SARAS/SMCC branding, competency iconography, and role-oriented navigation are coherent.
- Many pages use responsive grids and mobile breakpoints rather than fixed desktop-only layouts.
- Loading and some empty/error states exist.
- Provisional/confirmed status components and reusable shell components provide a foundation for a correct state model.

### Recommended Impeccable actions

1. **[P0] `$impeccable harden`:** Remove fabricated result fallbacks and make official controls depend on authoritative release state.
2. **[P1] `$impeccable clarify`:** Normalize pending, Proctor-confirmed, released, incomplete, and failed-grading terminology.
3. **[P1] `$impeccable distill`:** Remove Web Development, attendance, certificate claims, and stale year/program content from approved flows.
4. **[P2] `$impeccable typeset`:** Replace 10/11px off-ramp text and preserve readable mobile hierarchy.
5. **[P2] `$impeccable colorize`:** Consolidate hard-coded colors into the documented SARAS token palette.
6. **[P2] `$impeccable polish`:** Complete responsive, focus, contrast, and state QA after functional corrections.

> You can ask me to run these one at a time, all at once, or in any order you prefer.
>
> Re-run `$impeccable audit` after fixes to see your score improve.

## 10. Recommended implementation order

1. P0 result-state/release/PDF correctness.
2. P0 no-fabrication AI/execution and UI behavior.
3. P1 authentication/identity/privacy and production deployment hardening.
4. P1 approved domain model for programs, semester, sessions, assignments, rubrics, and policy versions.
5. P1 deactivation/removal of Web Development and attendance.
6. P1 upload enforcement and sandbox isolation.
7. P1 analytics/audit correctness and schema constraints.
8. Test recovery, full automated regression suite, and browser accessibility/responsive verification.
9. ERD, diagrams, figures, OpenAPI, and manuscript correction from the verified implementation.

The manuscript should be updated **after** the approved system-state model and schema are implemented and tested; otherwise, the documentation will simply drift again.
