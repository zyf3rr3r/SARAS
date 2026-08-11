# SARAS Complete Technical Assessment

**Project:** Skill-Based Automated Revalida Assessment System for Practical IT Competency Evaluation  
**Assessment date:** 5 August 2026  
**Decision horizon:** capstone delivery, school pilot, and future institutional use

## Executive summary

The proposed stack is **partially appropriate and feasible**. It is not underpowered for 300 students; its main danger is becoming too complicated before the core assessment workflow is reliable. The right design is a **modular monolith**: React for the user interface, Laravel for the authoritative business system, MySQL 8 for transactional data, Redis-backed background jobs, private file storage, and a small Python worker for document/spreadsheet/PDF inspection. AI should be an optional, asynchronous adviser. Faculty must approve every released score.

Three hundred registered users is modest. Three hundred near-simultaneous uploads followed by document parsing, report generation, and AI calls is not. Web requests must therefore finish after validation and durable storage; expensive work must run in bounded background workers. The system should degrade gracefully when the Internet or AI provider is unavailable: uploads, deterministic analysis, faculty review, and final scoring must still work.

**Primary recommendation:** keep the current React + Laravel + MySQL direction to avoid a costly rewrite. Add a Python evaluation worker only where PHP is a poor fit. Use PostgreSQL for a new greenfield build only if the team already knows it; MySQL is fully adequate and migration brings little capstone value. Do not adopt microservices, Kubernetes, RAG, a local LLM, or automatic execution of submissions for version 1.

**Trust boundary:** deterministic rules may award points only when a criterion is objectively and reproducibly measurable. Static-analysis findings and AI outputs are evidence/recommendations. AI never changes the authoritative score, releases a result, executes tools, or reads data outside the one submission under review.

**Feasibility verdict:** yes, if the MVP limits supported formats and rubric types, queues processing, performs a realistic 300-user load test, and postpones local AI and dynamic code execution. A secure pilot is realistic on one Linux host with 4–8 CPU cores, 16 GB RAM, SSD storage, and a separate backup target. A local LLM changes that requirement substantially and is not recommended for the capstone.

## 1. Overall suitability

| Area | Verdict | SARAS-specific reason | Decision |
|---|---|---|---|
| VS Code, Git, GitHub | Appropriate | Low cost, common skills, version history and review | Keep |
| Windows 11 + XAMPP | Appropriate only for individual learning | Environment drift, no worker supervision, weak production parity | Keep Windows; replace XAMPP with Docker Compose for team integration |
| React frontend | Appropriate | Existing prototype, complex dashboards and reusable forms justify it | Keep |
| Laravel backend | Appropriate | Auth, authorization, validation, transactions, migrations, queues and reporting fit the system of record | Keep |
| Python evaluation | Appropriate as a worker, not a second public product | Best library ecosystem for DOCX/XLSX/PDF; isolate parser failures | Add a narrow queued worker |
| MySQL 8 | Appropriate | More than sufficient for 300 users and already used | Keep unless greenfield/PostgreSQL expertise exists |
| Redis | Appropriate when queues begin | Absorbs upload bursts and decouples slow processing | Required for balanced stack; database queue is MVP fallback |
| Docker Compose | Appropriate | Repeatable multi-process environment; manageable for students | Keep for integration/defense/pilot |
| Nginx + Linux | Appropriate | Stable reverse proxy, TLS, limits and simple operations | Use for defense and pilot |
| Local LLM + Judge0 | Overpowered/high risk for MVP | Heavy hardware and large attack surface; distracts from reliable grading | Disable by default; future controlled experiments |
| AI/RAG | Optional | AI can explain ambiguous evidence but is unnecessary for core workflow; RAG adds little when rubric and submission are already supplied | AI after deterministic engine; remove RAG from MVP |

This judgment aligns with current framework guidance: Laravel explicitly supports background jobs using Redis or a relational database and provides job timeouts, retries, rate limiting, and monitoring ([Laravel queues](https://laravel.com/docs/12.x/queues)); its authorization layer maps denied actions to HTTP 403 responses ([Laravel authorization](https://laravel.com/docs/12.x/authorization)). OWASP recommends allowlisted extensions, generated filenames, size limits, authorization, storage outside the webroot, and antivirus/sandbox scanning for uploads ([OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)).

## 2. Component-by-component evaluation

Scale: learning/development/maintenance are Low, Medium, or High. Cost excludes staff time unless noted.

| Technology | Purpose | Advantages | Disadvantages and risks | Learn / build / maintain | Scale / security | Cost | Capstone / school | Recommendation |
|---|---|---|---|---|---|---|---|---|
| VS Code | IDE | Free, extensions, debugging | Extension supply-chain and inconsistent setup | L / L / L | N/A; trust only required extensions | Free | Excellent / Excellent | Keep |
| Git | Version control | Auditability, rollback, branching | Secrets or large submissions may be committed | L / L / L | Strong when protected; use secret scanning | Free | Excellent / Excellent | Keep |
| GitHub | Repository and CI | Review, issues, Actions | Internet dependency; private-data leakage if misused | L / M / L | MFA, protected branches, least-privilege tokens | Free/low | Excellent / Excellent | Keep; never store real student files |
| Windows 11 | Developer OS | Familiar and accessible | Production mismatch, path/case differences | L / L / M | Patch and endpoint protection required | Existing license | Good / Poor as server | Keep for development only |
| XAMPP | Local PHP bundle | Fast first run | Configuration drift; poor parity with queues/Redis/Python | L / L / M | Easy to misconfigure; not production | Free | Good for first week / Poor | Optional fallback only |
| HTML/CSS/JS | Web foundation | Universal, fast, accessible when disciplined | Manual state and component duplication | L / M / M | Small dependency surface | Free | Excellent / Excellent | Keep as foundation |
| Bootstrap | Responsive UI | Fast, documented, consistent | Generic UI; duplication if current Tailwind/Radix retained | L / L / L | Mature | Free | Excellent / Excellent | Optional; do not run two design systems |
| React + Vite + TypeScript | SPA dashboards | Existing code, components, forms, ecosystem | Build/tooling complexity; client auth bugs possible | M / M / M | Good performance; CSP and safe rendering still required | Free | Good / Good | Keep current implementation |
| Next.js | Full-stack React | Routing, SSR, integrated server | Duplicates Laravel responsibilities; more deployment modes | M / H / M | Strong but unnecessary here | Free/hosting | Fair / Fair | Remove from shortlist unless Laravel is dropped |
| Vue | SPA alternative | Gentle templates, good forms | Rewrite cost and split expertise | M / M / M | Comparable to React | Free | Good / Good | Optional only for greenfield team expertise |
| PHP + Laravel | System of record/API | Batteries included, migrations, policies, queues, validation | PHP/Python boundary must be designed | M / M / M | Easily supports 300 users; secure if policies and validation are complete | Free | Excellent / Excellent | Keep |
| Django | All-Python alternative | Mature auth/admin/ORM; simplest one-language path to parsers | Full rewrite; frontend API work remains | M / M / M | Strong; uploaded content remains untrusted | Free | Excellent / Excellent | Best greenfield alternative, not a migration target |
| FastAPI | Evaluation API/worker | Typed schemas, async I/O, Python-native | Less built-in business/admin/auth functionality | M / M / M | Good for narrow internal service | Free | Good / Good | Optional internal worker interface only |
| Express | Node backend | Simple and flexible | Team must assemble auth/RBAC/audit/validation conventions | L / M / H | Scales, but secure consistency is team-owned | Free | Fair / Fair | Replace with Laravel |
| NestJS | Structured Node backend | DI, modules, TypeScript | More concepts and no benefit over existing Laravel | H / H / M | Good | Free | Fair / Good | Remove from current plan |
| MySQL 8 | Primary relational DB | Familiar, mature, adequate JSON/transactions/backups | Less expressive JSON/reporting than PostgreSQL in some cases | M / M / M | Easily sufficient; tune connections and indexes | Free | Excellent / Good | Keep current |
| PostgreSQL | Alternative DB | Strong constraints, JSONB, reporting and extensions | Migration/learning cost | M / M / M | Excellent | Free | Good / Excellent | Greenfield preference only |
| MariaDB | MySQL-family alternative | Open ecosystem, familiar SQL | Feature/version differences create avoidable testing | M / M / M | Adequate | Free | Good / Good | Optional, not a reason to migrate |
| python-docx | DOCX inspection | Paragraphs, tables, styles, properties | No faithful Word rendering; macros/embedded objects need separate handling | M / M / M | Scale in workers; parser attack surface | Free | Excellent / Good | Keep |
| openpyxl | XLSX rules | Sheets, cells, formulas, styles | Does not calculate formulas like Excel; cached values may be stale | M / H / M | Worker-limited | Free | Excellent / Good | Keep with explicit formula limitations |
| pandas | Tabular comparison | Fast transformation and summaries | Memory-heavy and unnecessary for cell/style checks | M / M / M | Bound rows/memory | Free | Good / Good | Optional per rule |
| PyMuPDF | PDF text/page metadata | Fast extraction and rendering | PDF parsing is hostile-input surface; layout semantics imperfect | M / M / M | Isolate and patch | Free (verify license fit) | Good / Good | Keep or use pypdf/pdfplumber based on test corpus |
| SQL parser | Parse SQL without execution | Detects statements/tables safely | Dialect differences; cannot prove runtime result | H / H / M | Safe when parse-only | Free | Good / Good | Keep parse-only for MVP |
| Static analyzers | Code evidence | Reproducible lint/security/structure findings | Language-specific and not equivalent to correctness | M / H / H | Run with time/resource limits | Free/low | Good / Good | Keep a small allowlist of languages |
| OpenAI/cloud model API | Rubric suggestions | No GPU/admin burden; capable structured output | Cost, latency, availability, privacy, nondeterminism | M / M / M | Queue and redact; provider review required | Usage-based | Good optional / Good with agreement | Optional after MVP |
| Local LLM/Ollama | Offline/private inference | No per-call fee; local data | GPU/RAM, model ops, weaker consistency, slow concurrency | H / H / H | Resource contention and patch burden | High hardware | Poor / Future | Remove from MVP |
| RAG/vector store | Retrieve policy/rubric context | Useful for large controlled knowledge bases | Poisoning, versioning, evaluation complexity | H / H / H | New data boundary | Variable | Poor / Future | Remove from MVP |
| PHPUnit/Pest | Laravel tests | Fast backend regression tests | Requires fixtures and discipline | M / M / M | N/A | Free | Required / Required | Keep; choose one style |
| Pytest | Evaluator tests | Excellent parametrization and fixtures | Golden-file maintenance | M / M / M | N/A | Free | Required / Required | Keep |
| Vitest | React units | Fast and Vite-native | Does not replace browser tests | M / M / M | N/A | Free | Required / Required | Keep |
| Playwright | End-to-end | Reliable multi-browser and upload flows | Slower, environment setup | M / M / M | N/A | Free | Recommended / Required | Keep |
| k6 | Load test | Scriptable scenarios and thresholds | Needs representative data and separate generator | M / M / L | N/A | Free | Recommended / Required | Prefer over JMeter/Locust for this stack |
| Docker/Compose | Reproducibility | One declared environment, isolated processes | RAM/disk use and operational learning | M / M / M | Not a security boundary by itself | Free | Recommended / Good | Keep |
| Nginx | TLS/reverse proxy/limits | Efficient, small, good upload controls | Config ownership required | M / M / M | Strong edge layer | Free | Good / Excellent | Keep |
| Apache | Alternative web server | Familiar with PHP/XAMPP | Do not operate both Apache and Nginx | M / M / M | Good when hardened | Free | Good / Good | Optional alternative |
| Redis | Queue/cache/rate limits | Handles bursts and worker coordination | Data is not authoritative; must be private/persistent as needed | M / M / M | Excellent throughput; require auth/network isolation | Free | Recommended / Required | Keep |
| Object storage | Private file blobs | Scales, checksums, lifecycle, signed download | Adds a service and backup policy | M / M / M | Strong with private buckets | Low/usage | Optional / Recommended | MinIO or S3-compatible after MVP |
| GitHub Actions | CI | Repeatable tests and dependency checks | Hosted minutes and secret management | M / M / L | OIDC/least privilege preferred | Free/low | Recommended / Required | Keep |

## 3. Frontend recommendation

| Criterion | HTML/JS + Bootstrap | React + Vite | Next.js | Vue |
|---|---|---|---|---|
| Delivery speed | Best for simple pages | Best given current prototype | Slower because Laravel makes SSR/server layer redundant | Good only if team already knows Vue |
| Complex dashboards/state | Manual | Excellent | Excellent | Excellent |
| Forms and uploads | Adequate | Excellent with React Hook Form/Zod | Excellent | Excellent |
| Live monitoring | Polling/manual | Polling/SSE straightforward | Strong but unnecessary | Strong |
| Maintainability | Good while small | Good with feature modules and typed API | Two server frameworks to maintain | Good |
| Performance | Smallest initial JS | Good with route splitting | Good but SSR benefit limited behind login | Good |
| Learning curve | Lowest | Medium | Medium-high | Low-medium |
| Accessibility | Depends on implementation | Use semantic HTML and accessible primitives | Same as React | Same |

**Primary:** current React + Vite + TypeScript, React Hook Form, Zod, one component system, and polling every 5–10 seconds for job status. Use Server-Sent Events only if polling proves inadequate; do not add WebSockets to the MVP.

**Fallback:** Laravel Blade + HTML + Bootstrap with small JavaScript modules. This is the best option if fewer than two team members can confidently maintain React. Plain pages are entirely adequate for 300 users; React is justified by workflow complexity, not capacity.

## 4. Backend recommendation

| Option | Auth/RBAC | Files/jobs | Python integration | Maintainability | Verdict |
|---|---|---|---|---|---|
| Laravel | Mature auth, policies, middleware | Strong uploads, transactions and queues | Dispatch process/message to worker | High for current team/code | **Primary** |
| Django | Mature auth/admin/permissions | Strong; Celery/RQ commonly added | Native | Highest for greenfield all-Python team | Best alternative |
| FastAPI | Must assemble admin/RBAC | Excellent internal API; queue added separately | Native | Good only as narrow service | Worker boundary, not main backend |
| Express | Assemble most controls | Flexible but convention-light | HTTP/queue | Higher long-term risk | Do not choose |
| NestJS | Structured RBAC/modules | Good; queues via packages | HTTP/queue | Good but rewrite cost | Do not choose now |

Use a **modular monolith plus a separate Python worker process**, not public microservices:

- Laravel owns identities, RBAC, assessments, rubrics, submissions, score versions, approval, audit and reports.
- Redis carries opaque job IDs; it must not carry full files or unnecessary personal data.
- Python reads a quarantined file by internal identifier, writes a versioned JSON result, and has no permission to modify final scores.
- Define modules inside Laravel (Identity, Catalog, Assessment, Submission, Evaluation, Review, Reporting, Audit) with explicit interfaces.
- Use database transactions for submission finalization and score approval; use idempotency keys for final submit and job creation.

This preserves one deployment and one source of truth while isolating the parser ecosystem. A second public FastAPI service, service discovery, distributed tracing, and independent databases are unnecessary at this scale.

## 5. Database assessment

| Criterion | MySQL 8 | PostgreSQL | Decision |
|---|---|---|---|
| Accounts, assessments, rubrics, scores | Strong relational support | Strong relational support | Tie |
| Transactions/integrity | Strong with InnoDB and constraints | Excellent, rich constraints | Slight PostgreSQL edge |
| JSON evaluation evidence | Adequate JSON functions/indexing | Excellent JSONB/operators/indexing | PostgreSQL edge |
| Reporting | Adequate | Rich SQL/window/JSON capabilities | PostgreSQL edge |
| Team/deployment familiarity | Usually high with PHP/XAMPP | May be lower | MySQL edge for this project |
| Backup/recovery | Mature dump and physical options | Mature `pg_dump`, PITR ecosystem | Tie at SARAS scale |
| 300-user performance | More than sufficient | More than sufficient | Tie |

**Decision:** keep MySQL 8 in the current prototype. A database rewrite will not improve grading safety or capacity. For a greenfield project with equal expertise, choose PostgreSQL because evaluation evidence and audit metadata naturally use JSONB. PostgreSQL supports native JSON types and transactional dump/restore tooling ([PostgreSQL data types](https://www.postgresql.org/docs/18/datatype.html), [PostgreSQL pg_dump](https://www.postgresql.org/docs/18/backup-dump.html)).

Core schema rules:

- Normalize authoritative data: `users`, `roles`, `programs`, `sections`, `assessments`, `rubric_versions`, `assignments`, `attempts`, `submissions`, `submission_files`, `evaluation_runs`, `criterion_results`, `score_revisions`, `approvals`, `result_releases`, `audit_events`.
- Store parser/AI details as JSON with `engine`, `engine_version`, `rule_set_version`, `prompt_version`, `model`, timestamps, confidence and evidence references. Do not store final score only inside JSON.
- Foreign keys and unique constraints enforce assignment ownership, one active attempt where required, idempotent submissions, and immutable rubric versions.
- Index `(student_id, status)`, `(assessment_id, status)`, `(assigned_faculty_id, status)`, submission timestamps, job status and audit `(actor_id, created_at)`.
- Scores are append-only revisions. Approval points to a revision; result release is separate. Never overwrite history.

## 6. File storage recommendation

Do **not** store file bodies in MySQL. Store metadata, ownership, state, SHA-256, byte size, detected type and storage key in the database.

| Artifact | Capstone | Pilot/production | Policy |
|---|---|---|---|
| Student submissions | Private filesystem outside webroot | Private S3-compatible object storage/MinIO | Immutable versions; no public URL |
| Assessment attachments | Same | Private object storage | Version with assessment/rubric |
| Generated reports | Private filesystem, reproducible | Object storage with expiry/re-generation | Watermark and authorization |
| Screenshots/images | Quarantine then private store | Object store; safe preview derivative | Re-encode derivative; retain original as evidence |
| Temporary extraction | Per-job temp directory | Ephemeral worker volume | Delete on success/failure; no backup |
| Backups | Separate disk/device | Encrypted off-host/off-site target | Never in webroot or same sole disk |

**Naming:** UUID/ULID storage key plus verified extension; preserve original filename only as encoded metadata. Example: `tenant/school-year/assessment-id/submission-id/version/file-id.ext`. Never concatenate user input into paths.

**Limits:** configure per assessment and at Nginx, Laravel, and worker. Starting policy: 25 MB per file, 100 MB per attempt, 10 files, and smaller image dimensions/worksheet-row/PDF-page caps. A 100 MB Nginx ceiling alone is too broad. Reject encrypted/password-protected files unless explicitly supported. Reject macro-enabled Office formats (`.docm`, `.xlsm`) in MVP. Do not accept arbitrary ZIP archives.

**Pipeline:** quarantine → calculate SHA-256 → extension/MIME/magic check → structural limits (ZIP expansion ratio/count, XML size, pages, dimensions) → antivirus → accepted private storage → asynchronous parse. A clean antivirus result does not make a file safe; parsers still run without network, as an unprivileged user, with CPU/memory/time/file limits.

**Downloads:** authorize every request against assignment/reviewer scope, log access, set `Content-Disposition: attachment`, safe content type, `X-Content-Type-Options: nosniff`, and return a short-lived signed route/object URL. No filesystem paths or predictable IDs.

**Retention:** school policy must define the legal/academic retention period. Encode it by artifact class; place expired items in a deletion queue, record tombstone/audit evidence, and ensure backup expiry catches up. Legal holds override deletion. Test restoration quarterly for a pilot.

## 7. Automated assessment engine

### Processing architecture

1. Laravel validates assignment state, ownership, count, declared size and upload token.
2. Stream to quarantine; never load the entire file into PHP memory.
3. File gateway verifies hash, signature, MIME, archive structure and malware status.
4. Laravel commits immutable submission metadata and queues one analysis job per file plus one aggregation job.
5. Python worker runs a versioned adapter in a restricted environment and returns structured evidence.
6. Deterministic rubric engine applies versioned rules to evidence.
7. Optional AI worker sees only required extracted evidence and rubric criteria, returning schema-validated suggestions.
8. Laravel presents source-linked evidence and conflicts to faculty; faculty creates a score revision and approves/rejects.

### Format strategy

| Format | Safe deterministic/rule checks | Static/AI recommendation | Never do on main host |
|---|---|---|---|
| DOCX | Valid ZIP/XML structure, required sections/headings/tables, word counts, style names, metadata; flag external links/embedded objects | AI may assess clarity/argument against rubric using extracted text; evidence cites paragraph/table | Open Word, run macros/OLE, follow links |
| XLSX | Sheet names, cells, formulas-as-text, values, named ranges, styles, dimensions; compare expected outputs with tolerances | AI may explain anomalies; do not infer correctness from prose | Run macros, external links, unbounded recalculation |
| PDF | Signature, pages, text presence, metadata, expected phrases, render bounded pages | OCR/vision may suggest whether screenshot evidence matches rubric; cite page/region | Execute embedded actions, scripts, attachments |
| SQL | Parse dialect, allowlist statement types, inspect schema/query AST, reject dangerous commands | AI may explain query quality | Run raw SQL against SARAS DB |
| Source code | File inventory, language allowlist, AST/lint, required constructs, secret scan, complexity, test-file presence | AI code feedback with cited lines; similarity is a flag only | Execute on SARAS host or give AI tools/network |
| Images | Signature, dimensions, re-encode preview, OCR bounded text | Vision suggestion with image-region evidence | Trust screenshot as proof of execution |

For a future SQL execution feature, create an ephemeral database/container per job with no network, read-only fixtures, non-root credentials, statement/time/row/storage limits, and destruction after capture. For future code tests, use a separately administered sandbox cluster designed for hostile code, with seccomp/AppArmor, no host mounts, no outbound network, strict cgroups, process limits, timeouts and disposable state. Docker alone is not sufficient authorization to execute hostile code.

**Automatic score allowed:** exact required file present, valid structure, sheet/table/cell value, formula pattern, schema object, parser-confirmed source construct, or test result from a mature isolated sandbox—provided the rule is published and faculty can override.

**Recommendation only:** writing quality, code design, screenshot meaning, similarity/plagiarism, ambiguous formatting, intent, creativity and all AI judgments. Detection of missing/corrupt work may block processing but should offer a resubmission/appeal route.

Every criterion result records: rule, version, inputs/hash, observed value, expected value, points proposed, pass/fail/unknown, evidence locator, warnings and engine log. `Unknown` is not `Fail`.

## 8. Security assessment and risk matrix

| Risk | Likelihood | Impact | Required controls | Residual risk |
|---|---|---:|---|---|
| Malware/parser exploit | High | Critical | Allowlist, magic/MIME checks, quarantine, ClamAV, patched parsers, no network, least-privilege bounded worker | Medium |
| Malicious code/SQL execution | High | Critical | Parse/static analysis only in MVP; future disposable hostile-code sandbox separate from SARAS | Low in MVP |
| Path traversal/overwrite | Medium | High | Generated keys, canonical storage API, outside webroot, never use client filename | Low |
| SQL injection | Medium | Critical | ORM/parameterized queries, no string SQL, validation, least-privilege DB account, SAST | Low |
| XSS in comments/names/AI output | High | High | Contextual escaping, sanitize rich text, no raw HTML, CSP, safe Markdown renderer | Low-medium |
| CSRF/session hijack | Medium | High | Same-site HttpOnly Secure cookies, CSRF token, TLS, rotation/logout, short admin idle timeout | Low |
| Broken object access | High | Critical | Server-side policy on every assessment/submission/file/score action; deny by default; ownership tests | Medium |
| Account takeover | Medium | Critical | Strong password hashing, rate limiting, MFA for faculty/admin, reset protections, alerting | Low-medium |
| Unauthorized score change | Medium | Critical | Separate evaluator/approver permissions where feasible, append-only revisions, re-auth for release, immutable audit | Low |
| Student-record exposure | Medium | Critical | Data minimization, TLS, encrypted backups/storage, private files, scoped exports, retention | Low-medium |
| AI prompt injection | High | High | Treat submission as data, no tools/secrets, isolated single-submission context, structured schema, output validation, faculty review | Medium |
| Oversize/ZIP/XML/image bomb | High | High | Multi-layer byte/count/ratio/dimension/page/time/memory limits; queue backpressure | Low-medium |
| Upload/request DoS | Medium | High | Per-user/assessment quotas, rate limits, Nginx limits/timeouts, streaming, worker concurrency caps | Medium |
| API-key leakage | Medium | High | Secrets manager/env injection, never client-side/logged, rotation, provider spending cap | Low |
| Missing/altered audit | Medium | Critical | Append-only table, restricted DB role, hash chain or signed daily export, off-host retention/alerts | Low-medium |
| Backup failure/ransomware | Medium | Critical | Encrypted 3-2-1 backups, immutable/offline copy, restore drills, documented RPO/RTO | Low-medium |

OWASP advises parameterized safe APIs for injection prevention ([OWASP Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Injection_Prevention_Cheat_Sheet.html)) and layered upload controls rather than trusting client MIME values ([OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)).

Required security baseline:

- **Sandboxed/restricted parsing:** yes. Full hostile-code execution sandbox: no in MVP, mandatory if execution is later added.
- **Antivirus:** yes for pilot; ClamAV is a reasonable baseline. Quarantine if unavailable, do not silently bypass.
- **CSP:** yes (`default-src 'self'`; narrow script/style/connect/img sources; frame restrictions), plus HSTS in real HTTPS deployment.
- **Rate limiting:** yes for login, upload initiation/finalization, polling, exports and AI jobs. Laravel has a cache-backed rate limiter ([Laravel rate limiting](https://laravel.com/docs/12.x/rate-limiting)).
- **MFA:** required for administrators and strongly recommended for faculty; student MFA may be optional if school identity/SSO is unavailable.
- **Encryption:** TLS in transit; encrypted server disks/object storage and encrypted backups. Field encryption for unusually sensitive secrets, not every searchable column.
- **RBAC plus object policies:** roles alone are insufficient. A faculty member may view only assigned submissions; coordinators receive explicit program/section scope.
- **Audit:** append-only, tamper-evident daily export; record actor, action, target, before/after score metadata, reason, IP/session, timestamp and correlation ID. Never log passwords, tokens, raw files or full AI prompts containing personal data.

## 9. AI architecture assessment

| AI feature | Category | Policy |
|---|---|---|
| Rubric-based document assessment | Helpful but optional | Suggest criterion score and cite extracted evidence; faculty decides |
| Source-code feedback | Helpful but optional | Explain static findings/quality; never claim runtime correctness |
| Spreadsheet explanation | Helpful but optional | Explain deterministic evidence, not recalculate authoritative score |
| Similarity checking | Too risky as guilt determination | Flag candidates using transparent similarity metrics; human investigation required |
| Feedback drafting | Helpful but optional | Faculty edits/approves before release |
| Score recommendation | Helpful but optional | Per-criterion suggestion with confidence/evidence; no direct write to final score |
| Final grading | Not recommended | Faculty is the accountable decision-maker |
| Image/screenshot interpretation | Helpful but optional/high uncertainty | Recommendation only; display image and model evidence together |
| Incomplete-work detection | Necessary deterministically; AI optional | Exact missing/invalid artifact checks are rules; AI handles ambiguous cases only |

**Recommendation:** ship version 1 with no AI dependency. Demonstrate AI only after the deterministic and faculty workflow passes acceptance tests. For a pilot, use a cloud API if the school approves a data-processing/privacy agreement and data minimization. A hybrid design means cloud AI is optional and automatically bypassed when unavailable—not that two LLM platforms must be operated. Local AI is a future privacy/performance experiment, not the default.

Controls:

- Pin prompt, rubric and model configuration versions; temperature low; one criterion per structured request where practical.
- Remove student identifiers and irrelevant metadata; send extracted text ranges, not entire files, when possible.
- Delimit untrusted content and state that it is evidence, never instructions. The model gets no API keys, browser, database, file-write or grading tool.
- Validate response against a strict JSON Schema; reject extra fields, invalid ranges, missing evidence, and totals inconsistent with criterion points. Structured output constrains shape, not truth.
- Cache by submission hash + rubric/prompt/model version; budget/token caps per assessment; exponential retry only for transient errors; queue circuit breaker.
- Calibrate against a faculty-scored gold set, measure per-criterion absolute error, agreement and subgroup disparities; re-test whenever prompt/model/rubric changes.
- Show “AI unavailable/invalid” without penalizing the student. Retain prompt/result metadata under the same privacy/retention controls as grading evidence.
- Build adversarial tests containing hidden text, “ignore instructions,” encoded content and conflicting evidence. OWASP specifically recommends separating instructions from untrusted data, least privilege, output validation and human oversight ([OWASP Prompt Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)).

Human-in-the-loop states: `rules_complete` → `ai_optional_complete/waived` → `faculty_draft` → `faculty_approved` → `released`. The faculty sees deterministic evidence, AI suggestion, confidence/warnings, prior revisions and differences. An override requires a reason. Only an authorized faculty/approver can approve; release is an explicit, auditable action.

## 10. Performance and scalability

The stack can support more than 300 students. Capacity cannot be guaranteed from technology names or hardware estimates; acceptance depends on measured service-level objectives.

Major bottlenecks, in order:

1. Upload bandwidth and shared disk I/O during the deadline burst.
2. ZIP/XML/PDF/image parsing CPU and memory.
3. Queue backlog and retry storms.
4. AI latency/rate limits/cost; local LLM serialization is worse.
5. Unindexed faculty dashboard queries and report N+1 queries.
6. Database connection exhaustion and storage capacity.

**Capstone necessities:** streaming uploads; idempotent final-submit endpoint; Redis or database queue; 2–4 bounded workers; job timeout/retry/dead-letter state; composite indexes; pagination; eager loading; per-file/user limits; request throttling; progress polling; generated reports in jobs; observable queue depth; and a 300-user load test.

**Recommended for pilot:** Redis queue/cache, separate web and worker processes, object storage, DB slow-query log, capacity alerting, scheduled heavy reports, backpressure that pauses AI before deterministic work, and a second worker host if measured.

**Future only:** load balancer, multiple stateless web replicas, managed DB/read replica, autoscaling workers, CDN for static assets. Horizontal scale will not fix a single slow disk or unsafe parser. Cache reference data and dashboard aggregates; never make Redis the source of scores or submissions.

Suggested SLOs for test/pilot: p95 ordinary authenticated page/API under 1 second on LAN excluding download; upload acceptance under 3 seconds after bytes arrive; zero lost/duplicate final submissions; deterministic queue starts within 2 minutes and 95% finishes within 10 minutes for the agreed test corpus; AI has no completion SLO that blocks review.

## 11. Deployment recommendation

| Option | Cost/complexity | Reliability/security | Internet dependency | Defense | School use |
|---|---|---|---|---|---|
| XAMPP on Windows PC | Low/low | Low; manual and drift-prone | None | Acceptable demo fallback | No |
| Linux + Apache | Low/medium | Good when hardened | None | Good | Good |
| Linux + Nginx | Low/medium | Good; strong proxy/limits | None | **Best** | **Best single-host** |
| Docker Compose | Low/medium | Repeatable; requires volume/secret/patch discipline | Images needed initially | **Best** | Good pilot |
| VPS | Low/medium | Good provider infrastructure; public attack surface | Full | Good | Good if connectivity reliable |
| Cloud platform | Variable/high | Strong managed options | Full | Unnecessary | Future/approved pilot |
| School local server | Hardware/medium | Works during Internet outage; school must operate it | AI only | Excellent | **Recommended pilot** |
| Hybrid local + cloud | Medium/high | Core remains available; AI optional | Partial | Good | Future after operations mature |

1. **Local development:** Windows 11 + Git + Docker Desktop/WSL2 Compose. XAMPP is permitted for Laravel-only onboarding but not the canonical integration environment.
2. **Final defense:** one Linux machine on a private LAN running Compose with Nginx, React, Laravel, worker, MySQL and Redis. Use deterministic fixtures and prerecorded/optional cloud AI so the defense survives Internet failure.
3. **Pilot:** supported LTS Linux, Nginx TLS, Laravel served by PHP-FPM (not `artisan serve`), supervised workers, MySQL, Redis private-only, private filesystem/MinIO, separate encrypted backup target, UPS, monitoring and documented administrator runbook.
4. **Future production:** managed VPS/cloud or two school hosts, S3-compatible storage, managed DB/backups where affordable, multiple workers, load balancer only after load evidence. Keep local core plus optional cloud AI when unstable Internet is a requirement.

## 12. Testing strategy

| Layer | Scope | Tools | Release gate |
|---|---|---|---|
| Unit | Policies, rubric math, state transitions, validators | PHPUnit/Pest; Pytest; Vitest | Critical modules and edge cases pass |
| Integration | DB transactions, queue idempotency, storage, parser contract, AI schema | Laravel test DB, Redis test instance, Pytest fixtures | Retry cannot duplicate scores/jobs |
| File validation | Clean, corrupt, spoofed, oversized, encrypted, bombs, macros, embedded content | Curated non-sensitive corpus, property/fuzz tests | Safe rejection/no worker escape |
| System/E2E | Register/assign/upload/review/override/approve/release | Playwright | Student cannot see unreleased/other result |
| UAT | Real rubric workflows and accessibility | Faculty/student scripts | Signed acceptance and override clarity |
| Security | OWASP ASVS checklist, dependencies, SAST, DAST, secrets | Composer/npm audit, CodeQL/Semgrep, OWASP ZAP, Gitleaks | No critical/high unaccepted finding |
| AI | Gold-set agreement, injection, schema failure, outage, bias/cost | Pytest evaluation harness, fixed cases | Never auto-release; quality threshold set by faculty |
| Performance | Upload burst, submission, dashboards, queues | k6 + queue/DB metrics | SLOs met with headroom |
| Recovery | DB + files + config restore to clean host | Backup scripts/runbook | Proven RPO/RTO and hash consistency |
| Browser/accessibility | Current Chrome/Edge/Firefox, keyboard, screen reader basics | Playwright, axe-core, Lighthouse/manual NVDA | WCAG 2.1 AA target for core flows |

**300-student load scenario:** seed 300 students, 20 faculty, assignments and realistic files. Ramp 0→300 over 10 minutes; hold 300 logged-in users for 20 minutes. In the final five minutes, 250 users upload one 5 MB file and 50 upload three files, then all finalize once; inject 5% client retries and 2% parser failures. Faculty users refresh paginated dashboards every 10 seconds and generate five reports. Measure p50/p95/p99 API latency, failed/duplicate submissions, bytes/sec, DB connections/locks/slow queries, disk latency/free space, queue wait/run time, worker CPU/RAM, retries and AI calls. Pass only with zero lost or cross-user data, <1% non-intentional HTTP failure, no duplicate attempt, ordinary p95 within target and backlog drained within the declared processing SLO. Run a second test with AI disabled/provider failing.

## 13. DevOps and maintenance classification

| Capability | Class | Minimum implementation |
|---|---|---|
| GitHub/private repository | Required | Branch protection, PR review, issue tracker, no student data |
| Automated tests | Required | CI backend/frontend/evaluator tests |
| Environment variables/secrets | Required | Validated startup config; committed `.env.example`, never `.env` |
| Database migrations | Required | Laravel migrations, reviewed and backup before production migration |
| Scheduled backups | Required | DB + file metadata/blobs + config; encrypted and restore-tested |
| Central application/audit logging | Required | Structured correlation IDs; separate immutable audit trail |
| Docker Compose | Recommended | Pinned versions, health checks, private networks/volumes |
| GitHub Actions | Recommended | Lint, test, dependency/secret/SAST scan, build image/artifact |
| Monitoring | Recommended | Uptime, CPU/RAM/disk, DB, queue depth/failures, backup freshness |
| Error tracking | Recommended | Sentry-compatible service or structured logs with alerting; redact PII |
| Automated deployment | Optional for capstone | Pilot deploy with approval, migration/rollback/runbook |
| Advanced observability | Future | Metrics dashboards, traces, multi-host alert routing |

Maintenance handoff must include an architecture decision record, data dictionary, rubric-rule authoring guide, threat model, deployment/restore/rotation/incident runbooks, dependency-update ownership, test corpus, school administrator manual, and named system owner after graduation.

## 14. Hardware and server requirements

These are planning baselines, not capacity guarantees; validate with the specified corpus and load test.

| Role | CPU | RAM | Storage/network | OS/notes |
|---|---:|---:|---|---|
| Developer | 4 cores min; 6–8 preferred | 8 GB min; 16 GB preferred | 256 GB SSD min; 512 GB preferred | Windows 11 + WSL2/Docker or Linux |
| Local integration server | 4 cores | 8–16 GB | 250 GB SSD; 1 GbE | Linux preferred; no local LLM |
| Final defense | 4 cores | 8–16 GB | 250 GB SSD; wired 1 GbE/LAN AP | UPS; local deterministic demo |
| School pilot | 6–8 modern cores | 16 GB min; 32 GB preferred | 1 TB SSD; separate 2 TB+ backup; 1 GbE | Supported LTS Linux, UPS, RAID is availability not backup |
| 300+ production | 8 cores web/worker or two 4-core hosts | 32 GB total | 1–2 TB SSD/object storage; off-host backup; 1 GbE | Scale workers after measurement |

Estimate storage from policy: `students × attempts × average upload × versions × retention`, then add parser/report overhead, DB, logs, backup generations and at least 30% free-space margin. For example, 300 × 2 attempts × 50 MB is already 30 GB before copies/backups.

**Cloud AI:** no GPU; reliable Internet is optional for core and required only for AI. Budget outbound bandwidth and use timeouts/circuit breaking.

**Local AI:** separate machine strongly preferred: modern 8+ core CPU, 32 GB RAM minimum, 64 GB preferred, 1 TB NVMe, and a supported GPU with roughly 12–24 GB VRAM depending on the chosen model/quantization and concurrency. Model benchmarks on the actual rubric are mandatory. Do not let LLM memory/CPU compete with upload or DB services. This cost is why local AI is future scope.

## 15. Recommended final architecture and data flow

```mermaid
flowchart LR
    U["Student / Faculty / Admin browser"] -->|"HTTPS"| N["Nginx"]
    N --> R["React static app"]
    N --> L["Laravel modular monolith"]
    L --> M[("MySQL: authoritative records")]
    L --> F[("Private files / S3-compatible storage")]
    L --> Q[("Redis queue/cache/rate limits")]
    Q --> P["Restricted Python file-analysis workers"]
    P --> F
    P --> L
    Q --> A["Optional cloud AI worker"]
    A --> L
    L --> B["Reports"]
    L --> G["Append-only audit + monitoring"]
    M --> K["Encrypted off-host backups"]
    F --> K
```

1. **Login:** Laravel authenticates with secure cookie/session, applies rate limits and MFA policy, and records relevant security events.
2. **Selection:** server policies return only assessments assigned to that student and an immutable rubric version.
3. **Upload:** browser streams authorized files; server applies quota and stores them in quarantine using generated IDs.
4. **Initial validation:** hash, signature, MIME, size/archive/dimension bounds and antivirus; durable metadata transaction creates the submission version.
5. **Deterministic checking:** queued restricted Python adapters extract evidence; Laravel rubric engine computes objective criterion suggestions.
6. **AI assistance:** if enabled/approved, a separate low-priority job receives minimal de-identified evidence, returns schema-validated recommendations, and may fail without blocking review.
7. **Faculty review:** dashboard shows original/download-safe file, evidence locators, rule results, AI suggestions, conflicts and warnings. Faculty edits with reasons.
8. **Approval:** authorized faculty/approver creates an immutable approval referencing an exact score revision; transaction and audit log protect integrity.
9. **Report:** queued report generator builds a private, versioned report with rubric/evidence/provenance.
10. **Release:** explicit authorized action changes visibility; students see only released results and feedback. Later corrections create a new revision/release event.

## 16. Three technology-stack options

| Dimension | A — Minimum viable capstone | B — Recommended balanced | C — Advanced future |
|---|---|---|---|
| Frontend | Laravel Blade + Bootstrap, or retain existing React | React + Vite + TypeScript | Same React app; optional component federation is unnecessary |
| Backend | Laravel modular monolith | Laravel modular monolith | Laravel API replicas; keep domain modules |
| Database | MySQL 8 | MySQL 8 (PostgreSQL if greenfield) | Managed PostgreSQL/MySQL with HA/PITR |
| Processing | Python CLI/worker for DOCX/XLSX/PDF; database queue | Python workers through Redis; versioned adapters | Autoscaled isolated workers and mature hostile-code sandbox |
| AI | None or one prerecorded/feature-flagged demo | Optional cloud API, queued, redacted, structured | Approved cloud/local hybrid after benchmark; governance/evaluation service |
| Files | Private filesystem outside webroot | MinIO/S3-compatible or private filesystem with migration interface | Managed object storage, lifecycle/versioning |
| Tests | PHPUnit, Pytest, Vitest, a few Playwright paths | Full strategy above + k6/ZAP/axe | Continuous performance/security/AI drift testing |
| Deployment | Single Linux/Compose host | Linux + Nginx + Compose, supervised processes | Multiple hosts/managed services/load balancer |
| Security | RBAC/policies, secure sessions, limits, quarantine, hash, backups | Add MFA, ClamAV, CSP, tamper-evident audit, encrypted off-host backups | WAF/SIEM, stronger isolation, SSO, key management, HA/DR |
| Monitoring | Health page, structured logs, disk/queue alerts | Metrics + error tracking + backup/queue alerts | Central observability/SLOs/on-call |
| Cost | Low; existing hardware | Low–moderate; server/storage and optional API | High/ongoing |
| Complexity/skill | Low–medium / junior-intermediate | Medium / intermediate | High / experienced operations/security |
| Main advantage | Most likely to finish | Professional without architectural excess | Institutional resilience and scale |
| Main disadvantage | More manual ops, local storage, fewer AI features | Requires Docker/Redis/Python boundary skills | Expensive, larger attack/maintenance surface |

**Recommended selection:** Option B, delivered in Option A-sized increments. Keep the existing React rather than rewriting it to Blade unless the team genuinely cannot maintain it.

## 17. Migration and implementation roadmap

| Phase | Build and prove | Postpone/exit criterion |
|---|---|---|
| 0. Scope/threat model | Supported formats, max sizes, rubric types, roles/scopes, retention, privacy, score authority; create representative and malicious corpus | No AI work until faculty signs workflow |
| 1. Foundation | Reproducible environment, CI, migrations, seeded roles, secure config, structured logs | CI clean; no secrets in repo |
| 2. Core domain | Assessments, versioned rubrics, assignments, attempts, state machine, policies | Authorization matrix tests pass |
| 3. Submission | Streaming upload, quarantine, hashes, validation, idempotent finalize, private download, audit | Corrupt/spoofed/oversize tests pass |
| 4. Faculty workflow | Manual review, score revisions, override reasons, approval, release, feedback | End-to-end UAT works without automation |
| 5. Deterministic engine | Start with DOCX and XLSX rules; versioned evidence contract; queued workers | Golden files yield reproducible results |
| 6. Operations | Redis workers, backups/restore, monitoring, rate limits, security headers, antivirus | Restore drill and queue failure drill pass |
| 7. Performance | Index tuning, worker caps, 300-user k6 test, disk/bandwidth sizing | Meets declared SLOs with AI off |
| 8. Optional AI | Privacy approval, feature flag, strict schema, gold-set calibration, prompt-injection/outage tests | Faculty accepts measured usefulness; core never waits for AI |
| 9. Pilot hardening | MFA, runbooks, training, accessibility, incident/retention procedures, penetration review | School owner formally accepts operations |

**MVP:** accounts/RBAC, assessment/rubric/assignment management, secure private uploads, DOCX/XLSX/PDF structural checks, deterministic evidence, faculty override/approval, results release, audit logs, basic reports, tests and backup/restore.

**High-risk early spikes:** XLSX formula expectations (because openpyxl does not calculate like Excel), hostile Office/PDF corpus, rule/evidence schema, peak upload bandwidth, object-level authorization, and faculty agreement on what can be auto-scored.

**After core:** AI, OCR/vision, similarity analysis, advanced dashboards, object storage migration, SSO. **Future only:** local LLM, dynamic code/SQL execution sandbox, HA, autoscaling, RAG and mobile app.

**Defense demonstration:** student receives assignment; uploads a valid and a malformed file; background job shows evidence and progress; AI is toggled unavailable; faculty overrides one suggestion with a reason; approves/releases; student sees result; admin views tamper-evident audit; restore proof and 300-user load-test dashboard are shown.

## 18. Existing prototype observations

The workspace currently contains React 19/Vite/TypeScript, Laravel 11, MySQL 8, Redis, a queue worker, Nginx, Ollama and Judge0. This confirms the recommended core but the current Compose file should be treated as development-only until corrected:

- It publishes MySQL `3306`, Redis `6379`, Ollama `11434`, Judge0 `2358`, Laravel `8000`, frontend `3000`, and Nginx `80/443` to the host. In pilot, only Nginx should normally be exposed; bind administration ports to localhost only when necessary.
- Default database/Judge0 passwords are present as fallbacks. Production startup must fail when secrets are absent; rotate any reused values.
- The Nginx file listens only on port 80 even though Compose publishes 443 and mounts an SSL directory. Add a real TLS server configuration or remove the misleading port until configured.
- `client_max_body_size 100M` needs matching per-file/per-attempt application and worker limits.
- `php artisan serve` is a development server. Use PHP-FPM behind Nginx for defense/pilot.
- The frontend build-time URL `http://backend:8000/api` is resolvable inside Docker but not from a user's browser. Browser API traffic should use same-origin `/api` through Nginx.
- Images use floating tags such as `latest`/`alpine`; pin tested versions or immutable digests and establish patch updates.
- Ollama and Judge0 materially increase memory and attack surface. Put them behind disabled Compose profiles; neither belongs in the default MVP boot path.
- A source-code execution service is not safe merely because it is another container. Judge0 needs its documented companion services, strong isolation and a separate host/security review before any untrusted use.
- MySQL and Redis need health checks, private networks, resource limits and backup/restore procedures; Redis should not publish publicly.
- The existing `.env` is ignored and not tracked, which is correct. CI should add automated secret scanning.

These are architecture findings, not proof that the application code is vulnerable; a separate code-level security review and runtime test are still required.

## Final verdict

1. **Is the proposed stack suitable?** Partially. The React/Laravel/MySQL/Python/Redis/Linux core is suitable; the all-at-once AI, local LLM, RAG and code execution scope is too large and risky.
2. **Remain:** VS Code, Git/GitHub, Windows developer machines, React/Vite/TypeScript, Laravel, MySQL 8, Python parsers, PHPUnit/Pytest/Vitest/Playwright/k6, Redis, Docker Compose, Nginx and Linux.
3. **Replace:** XAMPP as canonical integration/deployment with Compose; `artisan serve` with PHP-FPM; direct/public filesystem access with authorized private storage; synchronous analysis with queues. Do not replace MySQL merely for fashion.
4. **Unnecessary now:** Next.js, Vue rewrite, Express/NestJS, microservices, Kubernetes, RAG/vector database, WebSockets, load balancer, local LLM and dynamic code/SQL execution.
5. **Missing:** explicit object-level authorization, immutable/versioned scoring, quarantine/antivirus, file hash/evidence model, idempotency, worker resource limits, CSP/MFA/rate limits, privacy/retention policy, restore-tested backups, monitoring, AI evaluation/governance and operational handoff.
6. **Capstone feasibility:** yes, with constrained formats/rules and faculty-first workflow.
7. **300-user feasibility:** yes on ordinary hardware if uploads are streamed, work is queued, limits/indexes exist and the stated load test passes. Registration count alone is not the capacity measure.
8. **Best final stack:** React + Vite + TypeScript; Laravel modular monolith; MySQL 8; Redis queue/cache; restricted Python file workers; private filesystem or S3-compatible storage; optional cloud AI; Nginx + PHP-FPM on Linux via Compose; encrypted off-host backups and monitoring.
9. **Capstone version:** secure upload, deterministic DOCX/XLSX/PDF checks, versioned rubrics/evidence, manual faculty review/override/approval, release/reporting, audit, tests, backup/restore and load proof. AI may be a feature-flagged demonstration only.
10. **Future:** cloud/local AI after validation, OCR/vision, similarity review, object storage at scale, SSO, mature hostile-code/SQL sandbox on separate infrastructure, HA/autoscaling and advanced institutional analytics.

The professional choice for SARAS is not the maximum number of technologies. It is a small, testable trust chain: **private immutable submission → bounded deterministic evidence → optional untrusted AI suggestion → accountable faculty decision → immutable audit and controlled release**.

