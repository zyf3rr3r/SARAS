# SARAS Phase 3.2 Implementation and Verification

December 10, 2026

Phase 3.2 changes the assessment workflow on the local Phase 3.1 baseline. Synthetic tests cover the principal scope, upload, evaluation, academic review, and release controls. Phase 3.2 remains partially verified. MySQL 8, Redis reset contention, academic races involving multiple roles or background jobs, several browser workflows, and the original requirements cross-reference remain open.

## Report 1 — Executive Implementation Summary

| Task | Disposition | Evidence and remaining work |
|---|---|---|
| 3.2.0 Previous phase follow-up | Implemented with verification limits | Execution gates, single-use reset, session enforcement, audit checks, enrollment assurance review. Redis and database-level audit controls remain open. |
| 3.2.1 Four competencies | Implemented on active upload, exam, rubric, grading and official result paths | API allowlists and historical fixtures exercised. Some read-only UI views still display historical Web Development labels. Exhaustive alias coverage and a browser upload matrix remain open. |
| 3.2.2 Attendance | Implemented | Ordinary check-in actions disabled, roster column and handler removed. Roster and seat access preserved. Historical fields remain in the schema. |
| 3.2.3 File validation and preview | Implemented with format limits | Office structure, resource ceilings, source inspection, authorized download and CSV/XLSX roster import checks. Resource profiling at production traffic and a complete malformed roster matrix remain open. |
| 3.2.4 Storage and submission history | Partially verified | Duplicate uploads cannot replace an earlier reference. Failed persistence cleans files recorded by the request. Crash recovery of files left between storage and commit and historical duplicate inventories remain open. |
| 3.2.5 Spreadsheet evidence | Implemented with bounded evidence | Formula expressions and caches have distinct states. Formula results requiring independent verification stay unresolved. Shared and unsupported expressions requiring translation may need review. |
| 3.2.6 Assessment states | Implemented on the main workflow | Grading jobs, review, and release use compatible schema states. Failure and lock checks exercised. Complete simultaneous academic workflow stress testing remains open. |
| 3.2.7 Rubric versions | Implemented in ordinary rubric APIs | Approved and referenced versions fork to drafts. Activation and upload select approved evidence by competency. Unpinned historical records and privileged direct database writes remain limitations. |
| 3.2.8 Itemized scoring | Implemented with historical evidence limits | Reviewer adjustments and authorization snapshots recorded. Historical criterion recommendations cannot be reconstructed when the evidence is absent. |
| 3.2.9 Concurrent academic changes | Partially verified | Simultaneous edits with the same revision return one success and one conflict. Row locks, in-transaction checks and duplicate release have regression coverage. Cross-role races and exact revocation timing remain open. |
| 3.2.10 Controlled recovery | Partially verified | Recovery is manual, limited, lock-aware and scoped to referenced files and recoverable states. Worker and Redis failure injection remain open. |
| 3.2.11 Reporting policy | Implemented on reviewed active surfaces | Stored rubric maxima control normalization, current ranking is unconfigured, charts use neutral scores, and academic cycle placeholders were removed. A full institutional report-by-report acceptance walkthrough remains open. |
| 3.2.12 Oversight operational flags | Existing lock preserved | Scoped technical pipeline capability has an existing backend path. Exam, roster and Proctor management authority for oversight remains institutionally unconfirmed. |
| 3.2.13 Frontend integration | Partially verified | Actual Edge login for four roles and assigned Proctor roster with a real Laravel backend. Full browser upload, registration, review conflict, release, and PDF journeys remain open. |

This implementation uses the existing schema and audit records for academic revisions and authorization snapshots. It uses a bounded OOXML reader for XLSX evidence. Word extraction retains its Python and PHP paths. The assessment-session requirement applies to active assessment uploads and explicit completion. Student identity activation, retake, resubmission entitlement, pass thresholds, and composite policy remain institutional decisions.

## Report 2 — Previous Phase Follow-Up

| Check | Finding and correction | Verification and remaining risk |
|---|---|---|
| AI and sandbox containment | A service becoming reachable used to change execution readiness. Ollama generation, Judge0 execution, containerized programming checks, the SQL evaluation sandbox and the legacy web runtime now require a synthetic test environment and explicit test configuration. Health checks report disabled channels without probing them. | The default fixture test configures an available HTTP response and verifies zero requests to it. SQL and programming return unavailable execution evidence. Live prompt-injection resistance, container isolation, and model output behavior remain pending. |
| Password reset | Laravel cache retrieval and deletion are separate operations. Consumption now uses a per-token cache lock around retrieval and successful deletion. The cache key is a SHA-256 digest, the token expires after one hour, and password replacement, session revocation and audit insertion share a database transaction. Mail failures record only the exception type and synthetic account identifier. | Two simultaneous HTTP requests went to separate Laravel processes with one database-backed SQLite cache. One returned 200, one returned 400 and replay returned 400. Existing tests capture delivery with Laravel Mail fake and verify JWT revocation. Redis, external mail transport and a separate expiry-boundary run remain unverified. |
| Assessment sessions | An upload previously passed when its student had created no session. The new check requires the matching student, exam, active state and token inside upload persistence. Completion locks the active session, and ordinary staff responses hide its token. | API tests exercise absent token, wrong token, valid token, completion and subsequent upload denial. Cross-exam and concurrent session creation are guarded by code and require additional simultaneous test coverage. This control authorizes assessment actions. Attendance mutation is independent. |
| Audit integrity | `AuditLog` model events reject update and delete. `ImmutableAuditLogBuilder` rejects bulk update, delete, force delete and upsert. Search of application routes and maintenance commands found no ordinary raw writes changing or deleting those rows. User deletion can otherwise trigger foreign-key updates to audit authorship. The ordinary delete route rejects accounts linked to audit or academic records. | Phase 3.1 model/builder protection and scoped read tests remain in the regression suite. SQL clients, raw and base query builders, migrations, privileged grants and database cascades still require database-side protection review. Historical audit records were untouched. |
| Student activation | Registration compares a roster identifier and normalized name. These values may be known by another person and provide limited evidence of account ownership. | Existing synthetic registration tests cover invalid identifiers and names. The institutional decision remains how to deliver a single-use activation credential through a verified channel and handle re-issuance and expiry. |

## Report 3 — Four-Competency Scope Matrix

`AssessmentScope` owns operational competency and format rules. Enabled exam skills expose `allowed_extensions` to the submission form. The upload validator and exam/rubric APIs enforce rules independently of the UI.

| Competency | Extension | Frontend, backend and rubric enforcement | Upload evidence and historical handling |
|---|---|---|---|
| Word Processing | `.docx` | Assigned and enabled skill, API validation, and approved rubric criteria | A real DOCX fixture is uploaded with SHA-256 recording. Corrupt and macro-enabled archives are rejected. Older file records remain available under existing access checks. |
| Spreadsheet | `.xlsx` | Assigned and enabled skill, API validation, and approved spreadsheet criteria | XLSX fixtures exercise extraction and evidence. Legacy CSV/XLS are excluded from student submission. CSV roster import remains an administrative operation. |
| Database | `.sql` | Assigned and enabled skill and approved database criteria. Upload remains available with execution disabled. | Source signatures and UTF-8 checks apply. SQL grading that needs execution produces unresolved evidence. Live SQL grading is outside this verification. |
| Programming | One `.py`, `.java`, or `.c` | The allowed list narrows to the approved language when the exam specifies one. Approved criteria and test definitions remain available to authorized evaluators. | A Python file passed the session-gated upload test. Disguised archives and multi-file submissions were rejected. Java and C end-to-end uploads and sandbox execution remain unverified. |

Historical Web Development submissions retain their files, scores and read access for authorized users. With Web Development disabled, ordinary exam and rubric mutation, new submissions, grading and official current result calculations are guarded. Explicit synthetic compatibility tests exercise the historical implementation. The Attendance column, update handler and subtitle were removed from the Proctor roster. Check-in endpoints remain disabled in institutional configuration. Room, seat, schedules, student rosters and Proctor assignments remain operational.

## Report 4 — File Security and Extraction

The assessment file limit is **20,971,520 bytes**. The frontend obtains accepted formats from the exam API, and Laravel uses a 20,480 KiB upload rule. The packaged PHP setting uses 20 MiB per file. Nginx and the PHP total request limit leave 25 MiB for the multipart request. The original file limit is independent of the 50 MiB expanded archive ceiling.

- DOCX/XLSX validation checks ZIP consistency, server-inspected file type, required XML parts and document types. It bounds the package to 500 entries, 25 MiB per expanded entry, 50 MiB expanded total, and a 100:1 compression ratio for entries of at least 1 MiB. It reads bounded entry bytes, compares the byte count and CRC, checks path safety and duplicate names, and rejects symbolic links, active embedded content, macros and unsafe XML declarations.
- Source validation checks the configured extension, Fileinfo inspection, binary signatures, UTF-8 and control bytes. File content validation is separate from any compiler or execution verdict.
- Office parsers receive validated packages. XLSX extraction visits populated cells and bounded metadata without materializing the declared worksheet rectangle. PHP applies the package and cell ceiling before fallback or preview. Python explicitly represents literals, formula text, missing caches, cached values, errors, external references and unsupported forms. Both evaluation parsers keep cached numbers out of literal value checks. Result-dependent rules and affected cells without reliable evidence yield `NEEDS_REVIEW` with null awarded points.
- Stored preview responses enforce submission ownership and path containment, media allowlists, `nosniff`, a restrictive content policy and private caching. SVG, PDF and unrecognized media leave the endpoint as attachments. Approved source text renders as plain text. Parsed Office previews have the same upload validation before reading the file.
- Administrative import accepts CSV and XLSX up to 10 MiB, validates and bounds roster rows, and expects literal spreadsheet input. Older binary XLS has no parser in this workflow.
- New uploads write a unique server-named file. The student-row lock serializes first submissions for the existing student/exam/competency cardinality. The database transaction creates the reference and audit event together. Failures remove only the paths created by that request. Existing references survive rejected replacements. Technical recovery dispatch does not prune historical content.

An abrupt process exit between writing a file and committing its database reference can still leave an orphan. An inventory and reconciliation process needs a protected storage snapshot and explicit reference checks before deletion. Any future formula recalculation needs an isolated, resource-limited evaluator with network and external workbook access disabled, a documented supported function set and independent reference results.

## Report 5 — Assessment State Machine

The migration defines `submissions.status` as an ENUM with `submitted`, `queued`, `processing`, `checking`, `checked`, `checks_done`, `ai_grading`, `ai_done`, `provisional`, `faculty_review`, `flagged`, `graded` and `grading_failed`. `final_scores.status` is `provisional`, `confirmed` or `overridden`. `is_released` and release metadata are separate fields. The AI status column is a string. Deterministic check statuses use the legacy ENUM `passed`, `failed`, `warning` and `skipped`, with evidence status in a separate string column.

| Event | Authoritative effect | Guard and actor |
|---|---|---|
| Accept submission | Validated file reference persists and submission enters `queued`. | Student owns an active assigned examination and matching session. Deadline and extensions are enforced. |
| Grade | `queued → checking → checked → ai_grading → provisional` or `flagged`. | Worker locks the submission and checks its state. Missing required evidence sets unresolved status. Default AI and sandbox paths return unavailable. |
| Infrastructure failure | Worker failure can persist `grading_failed`, with an audit record. | Failure callback checks the locked current record. Academic completion and released scores are protected from resetting. |
| Review and confirmation | Provisional or unresolved evidence can become `graded` with a confirmed/overridden score after adjudication. | Current revision, score bounds, required remarks, role and scope checks apply. In-flight grading conflicts with academic review. |
| Official release | A complete scoped result receives `is_released`, releaser and release time. The confirmed submission remains `graded`. | Explicit assigned Proctor action, or institutionally enabled and scoped authority. Repeat requests are idempotent under the same release scope. |
| Technical recovery | An eligible failed or sufficiently old queued submission can be requeued with a recovery audit entry. | Manual command, no held grading lock, file reference, and remaining recovery allowance. Reviewed, confirmed, and released records are ineligible. |

The worker commits the protected evaluation and completion audit together. Status events and websocket presentation still need worker integration testing against a live queue. Duplicate delivery, academic lock and release idempotence have synthetic regression coverage. The test environment confirms MariaDB ENUM behavior on the selected paths. MySQL 8 remains open.

## Report 6 — Academic Data Integrity

Draft changes preserve approved and referenced source versions. Bulk edits and renames can produce new drafts with their own identities and versions. Name-only revisions copy the existing criteria and test cases into the new draft. Approval metadata stays with the original. New uploads pin the selected approved rubric ID and version. Active examinations cannot approve an overlapping rubric for a competency that already has one. The ordinary rubric API cannot delete approved or referenced versions. Older unpinned submissions still depend on available evidence for resolving the applicable rubric. A reliable historical reconstruction needs institutional records.

Deterministic checks retain evaluated evidence. AI-derived recommendations have their own fields where recorded. Human awarded points and reviewer feedback live in criterion score records. The official release is a separate action on confirmed scores. Existing unverified AI recommendations and missing multi-criterion history stay unavailable. Legacy totals are not spread across rubric criteria to fabricate itemized results.

Adjustment histories store previous and updated points, criterion and maximum, explanatory remark, reviewer ID and time. The corresponding immutable audit event references the adjustment IDs and snapshots reviewer role, authorization context and rubric identity/version. The snapshot remains independent of later user-account edits. Existing historical adjustments without a snapshot were not backfilled.

The reviewer must supply a revision token derived from the academic record and its audit sequence. The write path rechecks it after acquiring row locks, and the frontend reloads after HTTP 409. Release and reprocessing also lock overlapping records and check their current academic state. The stale-edit API regression and a simultaneous test across two PHP workers verify that the accepted adjustment persists and the competing request receives HTTP 409. The simultaneous test used one evaluator identity in both requests on SQLite. Multiple-evaluator, edit-versus-release, edit-versus-confirm, grade-versus-confirm, and live revocation tests remain outstanding.

## Report 7 — Database Changes

No new migrations, columns, indexes or unique constraints were added. The code uses existing rubric pin fields, criterion scores, adjustment histories, audit scope fields and final-score release fields. A synthetic MariaDB 10.4.32 schema and an in-memory SQLite schema were used for regression. The browser and reset checks used a separate temporary SQLite file. The primary database was never selected as a test or migration target.

The existing schema permits multiple submission rows per student/exam/competency. New uploads serialize on the existing student row and reject duplicates. Historical duplicate prevalence and exact permitted attempt cardinality require a separately authorized read-only inventory. A future migration would first require a consistent application database and submission storage backup, database engine and foreign-key inventory, synthetic restore rehearsal, and privacy-preserving integrity comparisons. Primary migration authorization remains a separate requirement for any future schema changes.

## Report 8 — Frontend and API Integration

| Role | Actual browser evidence | PHP/API evidence and remaining browser coverage |
|---|---|---|
| Student Examinee | Signs in with a fixture student ID and reaches the student area in Edge. | Existing registration and release-confidentiality tests plus new targeted upload/session coverage. Browser registration, full upload and released PDF journey remain open. |
| Proctor Evaluator | Signs in, opens the assigned roster, sees the synthetic student, and sees no Attendance column. | Rubric fork, itemized adjustment, stale revision and release tested at the Laravel API. Browser editing, conflict, confirmation and release click-through remain open. |
| EDP System Administrator | Signs in and reaches examination administration. | Existing admin and scope tests exercise permitted operations and deny academic scoring and release. Remaining admin screens need a browser walkthrough. |
| Dean/Program Chair | The Dean fixture signs in and reaches the oversight analytics route. | Scoped reads and disabled-by-default academic/operational capabilities covered by existing tests. An independent Program Chair browser session and synthetic enabled workflow were not exercised in Edge. |

Vitest covers TypeScript helpers and React rendering tests. The Edge smoke ran through actual browser inputs against a real Laravel server. Simultaneous password reset and criterion edit verification called two Laravel HTTP workers from Node. Both used the same disposable application database and real API responses.

## Report 9 — Updated Security Remediation Matrix

| Finding | Current disposition |
|---|---|
| Unverified AI or sandbox could process submissions if online | Contained with explicit test-only execution gates. Prompt injection, live AI inputs and outputs, Judge0 isolation, SQL sandbox isolation and host hardening remain open. |
| Concurrent password token consumption | Fixed with per-token lock and verified against a shared database-backed SQLite cache. Redis and real SMTP remain open. |
| Assessment session omission | Fixed for uploads and explicit completion. Token ownership and exam binding enforced. |
| Audit history bypass or loss of authorship | Existing Eloquent guards retained. Ordinary deletion of a linked account is rejected. Database permissions, grants, triggers and raw write controls remain open. |
| Identity assurance by roster values | Assurance limitation remains. Institutional enrollment credential policy is pending. |
| Direct API competency and format bypass | Authoritative scope, format and rubric checks applied. Legacy history remains readable under ordinary authorization. |
| File traversal, active preview content, archive and parser abuse | Traversal, SVG/active inline content, entry and expansion limits, macros and unsafe XML checks implemented. High-load parser memory and malformed-parser differential testing remain open. |
| Unauthorized academic release, overrides and confidentiality | Existing authorization and redaction protections retained. Fresh transactional checks and reviewer revision checks added. End-to-end browser coverage remains partial. |
| Silent rubric or evaluation replacement | Approved/reference copies fork. Existing submission references are protected. Historical unpinned versions require separate evidence. |

The prior December 10 remediation matrix was not included as a local artifact. The rows above cover findings named in the authorization and the corresponding code paths. Unidentified entries in the prior matrix retain their previous status.

## Report 10 — Test and Build Results

See the execution totals below. MariaDB counts overlap SQLite coverage. Test counts from different engines are not additive.

| Check | Command and execution environment | Result |
|---|---|---|
| Laravel full suite | PHPUnit 11.5.56 on PHP 8.4.19, in-memory SQLite. Used `php -d auto_prepend_file=vendor/autoload.php vendor/bin/phpunit -c .phase32-phpunit.xml --do-not-cache-result --colors=never`. The temporary XML matched `phpunit.xml` except for the bootstrap attribute because the Windows sandbox returned false for PHP `is_readable` even when the file could be required directly. XLSX invoked Python 3.14 via `SARAS_PARSER_PYTHON`. | **143 passed, 1,279 assertions, 0 failures, 18 skips.** Baseline was 139 passing tests with 18 skips. |
| Targeted security and academic integrity | Same Laravel/SQLite harness filtered to `Phase32AssessmentWorkflowTest`, `ScopeFeatureFlagsTest`, `FileParserServiceXlsxTest`, `SubmissionUploadSecurityTest`, `OfficialScoreNormalizationTest` and `ExamRubricApprovalTest`. | **26 passed, 182 assertions, 0 failures, 0 skips.** These tests are included in the full-suite count. |
| Isolated relational integration | Same PHPUnit harness with the dedicated MariaDB 10.4.32 schema on loopback port 43328 and a filter for Phase 3.2, rubric approval, official results, score normalization, scope flags, and Phase 3.1 authentication/governance security tests. | **37 passed, 394 assertions, 0 failures, 0 skips.** Baseline was 33 passing integration tests on MariaDB. |
| Frontend Vitest | `node node_modules/vitest/vitest.mjs run`, Node 24.11.1, Vitest 2.1.9. | **23 passed** across 5 files, 0 failures and 0 skips. Baseline was 23 passing tests. The runner reports test counts. |
| Browser/API concurrency | `pwsh -NoProfile -File tests/browser/run-phase32.ps1`, real Edge 158, Vite, separate PHP workers and a dedicated temporary SQLite file. | **3 passed, 0 failures, 0 skips.** One Edge test covers four role sign-ins and the Proctor roster. Two real HTTP tests cover simultaneous reset consumption and simultaneous criterion edits. |
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit`. | **Passed.** |
| Production build | `node node_modules/vite/bin/vite.js build`, then `node node_modules/esbuild/bin/esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist`. | **Passed.** Vite reports a large-chunk advisory. The package-manager wrapper tried to fetch from npm and failed in this environment, so the installed build binaries ran directly. |
| PHP syntax | `php -l` for PHP files under application, configuration, routes, database and tests. | **171 passed, 0 failures.** Baseline was 166 checks. |
| Python parsers | `py -B -m unittest discover -s server-backend/scripts/parsers -p test_parse_xlsx.py -v`, Python 3.14.0. | **3 passed, 0 failures, 0 skips.** Fixtures cover literal/formula/cache evidence, malformed XML/ZIP and around-limit archive behavior. |
| MySQL 8, Docker and live Qwen3 | `docker info --format '{{.ServerVersion}}'` could not reach the Docker Desktop Linux engine. | **Unverified.** The available native relational server was MariaDB 10.4.32. Docker grading and live inference did not run. |

For local parser setup, create a virtual environment and run `python -m pip install -r server-backend/scripts/parsers/requirements.txt`. Set `SARAS_PARSER_PYTHON` to that environment’s interpreter. XLSX uses the standard library. DOCX requires the pinned `python-docx` package or the validated PHP fallback. The isolated pip install attempted during verification could not resolve the package index. No global dependencies were installed.

## Report 11 — Updated Requirements Traceability Matrix

The original REQ-01 through REQ-29 definitions and prior classifications were unavailable in the worktree and authorization attachment. Each ID needs its original definition before verifying or changing its status. Report 1 traces the authorized Phase 3.2 tasks to observed implementation and test evidence.

| IDs | Status |
|---|---|
| REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-10 | Source definition unavailable |
| REQ-11, REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-18, REQ-19, REQ-20 | Source definition unavailable |
| REQ-21, REQ-22, REQ-23, REQ-24, REQ-25, REQ-26, REQ-27, REQ-28, REQ-29 | Source definition unavailable |

Manuscript corrections to track separately include the currently active four competencies, exclusion of automated attendance, separate confirmation and release, the 20 MiB implementation convention, unconfigured academic policies, verified MariaDB version, fail-closed engine status and remaining live verification. The November 24 DOCX was unavailable. Manuscript and diagram files were left untouched.

## Report 12 — Git and Data Preservation

Work started on clean `main` at `2575310`. Existing local checkpoints `d5eb68c`, `0b1ef3f`, `fb91a49` and `2575310` remain in history. `HEAD` remains at `2575310`. The final working tree contains 69 modified files and 10 new deliverables. The Phase 3.2 checkpoint was deferred because acceptance coverage remains incomplete. No external push or deployment was performed.

Backend changes cover controllers, models, evaluation and scoring services, assessment support, queue recovery, API routes, Docker/PHP parser dependencies, email/PDF rendering, and synthetic tests. Frontend changes cover the submission form, review and roster, analytics, cycle context, charts, score formatting and their tests. New files cover assessment scope/state/revision, the Phase 3.2 PHP tests, spreadsheet tests and Python requirements, the Edge/reset test harness and this report. Exact paths can be checked with `git status --short` and `git diff --name-only HEAD`.

`git diff --check` passed. A pattern scan of added lines and new files returned zero matches for private-key headers, common provider tokens, embedded credential URLs and long hardcoded secret assignments. No private `.env` file is tracked. This scan covers known patterns and changed content. It does not constitute a repository-history secret audit.

The configuration file identifies the primary connection as MySQL-compatible. The live primary engine and historical row contents were not queried. Schema inspection used tracked migrations and isolated test databases. Primary records, attachments and audit files were neither migrated nor seeded. No checksum comparison of primary records was taken. Historical counts in the authorization remain historical references. Test harnesses generated ephemeral credentials in process memory.

## Report 13 — Phase 3.3 Readiness

Phase 3.3 remains gated on a verifiable Docker worker and isolated MySQL 8 environment, approved development fixtures, engine-specific runtime validation, and explicit researcher authorization. Its technical prerequisites include defense against prompt injection using untrusted evidence, constrained Judge0 execution, an isolated SQL execution identity and database, tested queue visibility and worker timeout behavior, audit-storing database permissions, and live Qwen3 8B behavior using synthetic inputs. Phase 3.3 work has not started.
