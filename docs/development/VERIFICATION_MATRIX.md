# Development verification matrix

## Phase 3.3 acceptance checklist

On December 19, 2026, all Phase 3.3 isolated development and synthetic verification checks completed and passed. The default fail-closed Laravel PHPUnit regression on PHP 8.4.19, PHPUnit 11.5.56, and in-memory SQLite (`php vendor/bin/phpunit --colors=never --do-not-cache-result`) finished with 162 passed, 0 failed, and 18 skipped (1,416 assertions). Those 18 Docker-dependent sandbox tests (`SandboxEvaluationIntegrationTest` and `SandboxSecurityHardeningTest`) were executed separately against live `saras-runner:latest` and isolated `mysql:8.4` (`8.4.11`), passing 18/18 (0 failed, 0 skipped, 62 assertions). Live disposable container runs also passed MySQL 8.4.11 relational regressions (46/46, 487 assertions), database-level audit triggers and restricted `saras_app` grants (12/12 checks), Redis 7 queue/lock/recovery/password-reset contention (`predis/predis` v3.8.2), isolated MySQL 8.4.11 SQL execution limits, hardened Judge0 1.13.1 execution for Python, Java, and C, local Ollama `0.40.11` (`qwen3:8b`, `Q4_K_M`, CPU `size_vram: 0`), a full 4-competency synthetic pipeline through official PDF release, and Edge 158 browser/two-worker suites (`run-phase32.ps1` 3/3 and `run-phase33.ps1` 4/4). Frontend Vitest (23/23), TypeScript (`tsc --noEmit`), Vite/esbuild production build (`npm run build`), Python parser tests (3/3), PHP syntax lint (178/178), and `docker compose config --quiet` (exit 0, zero warnings) all passed.

### Phase 3.2A closeout

- [x] Preserve Phase 3.2 changes and create local checkpoint `3452f11`.
- [x] Restore the 29 requirements and security findings in `f17c7f1`. [Requirements](../requirements/TRACEABILITY_MATRIX.md) · [Security findings](../security/SECURITY_FINDINGS.md)

### Infrastructure

- [x] Verify Docker environment and harden Docker services. Verified on December 19, 2026 against Docker Engine `29.6.2` (Linux containers). Hardened `docker-compose.yml` (removed obsolete `version` key, added `no-new-privileges:true`, `mem_limit`, and `pids_limit`, separated operational `mysql:8.4` from internal `eval-db-network` `mysql-eval` with `--local-infile=0 --secure-file-priv= --max-connections=50 --max-execution-time=10000`, set `REDIS_CLIENT=predis`, added Redis healthcheck, added `judge0-workers`, `cgroup: host`, cgroups v2 per-process/thread limits, and `docker/judge0.Dockerfile`). `docker compose config --quiet` exited 0 with zero warnings.
- [x] Verify MySQL 8 compatibility on a disposable instance. Verified on disposable `mysql:8.4` (`8.4.11`): all migrations applied cleanly and the relational PHPUnit suite passed 46/46 tests (487 assertions, 0 failed).
- [x] Verify Redis workers, duplicate delivery, and recovery. Installed `predis/predis` v3.8.2 and updated `config/database.php`, `docker-compose.yml`, and `.env.example`. Verified on disposable `redis:7-alpine`: `PING=PONG`, duplicate `ProcessGradingJob` delivery skipped while `grading_lock_submission_{id}` is held, `php artisan queue:work redis --once` transitioned `queued -> provisional` (10 pts, 1 attempt), `php artisan saras:recover-stranded-submissions` recovered 1 stranded submission onto Redis and completed to `provisional`, and two-worker concurrent `/api/auth/reset-password` under restricted `saras_app` MySQL credentials returned `[200, 400]` plus replay `400`.
- [x] Verify database-level audit protection with restricted application credentials. Added [apply-audit-protection.sql](../../docker/mysql/apply-audit-protection.sql) and verified on MySQL 8.4.11 (12/12 checks passed): `saras_app` operational DML succeeded, DDL (`ALTER`/`DROP`) was denied, and `UPDATE`/`DELETE` on `audit_logs`, `score_adjustment_histories`, and `ai_evaluation_attempts` were blocked by least-privilege `SELECT, INSERT` grants for `saras_app` and by `BEFORE UPDATE`/`BEFORE DELETE` triggers even for `root`.

### Deterministic evaluation

- [x] Verify DOCX extraction and XLSX formula, cache, and literal evidence on synthetic parser fixtures.
- [x] Verify isolated MySQL 8 SQL execution and limits. Updated `DatabaseSandboxService` and `config/database.php` (`eval_mysql`, `max_execution_time`, `MAX_RESULT_ROWS = 1000`, `expected_order_by`, table identifier guard, `allow_synthetic_sandbox_execution` gate). Verified live on isolated `mysql:8.4` (`8.4.11`): `SARAS_SQL_Test01_Correct.sql` passed all checks, `SARAS_SQL_Test01_Buggy.sql` detected discrepancies, `SELECT SLEEP(10)` halted in `2,049 ms` by `max_execution_time`, `SELECT user FROM mysql.user` denied, `LOAD_FILE('/etc/passwd')` blocked, and `0` leftover ephemeral databases or users remained. All 18 previously skipped sandbox tests in `SandboxEvaluationIntegrationTest` and `SandboxSecurityHardeningTest` passed (18/18, 62 assertions).
- [x] Verify live Judge0 execution and resource limits separately for Python, Java, and C. Hardened `Judge0Service` (Python/Java/C allowlist, `enable_network: false`, bounded CPU/wall/memory/process/file-size limits, `X-Auth-Token`, stray-request guard, redacted errors) and built [judge0.Dockerfile](../../docker/judge0.Dockerfile) (`saras-judge0:1.13.1`, wrapping OpenJDK 13 `javac`/`java` with SerialGC and bounded `CompressedClassSpaceSize`/`ReservedCodeCacheSize`/`Xmx` for Linux cgroups v2 `RLIMIT_AS` compatibility under SARAS's 512 MiB cap). Verified live on Judge0 `1.13.1`: Python (`71`) `2/2` accepted, wrong output rejected, syntax error caught, infinite loop halted with `Time Limit Exceeded` (`status_id: 5`), outbound network blocked (`NET_BLOCKED`); Java (`62`) `2/2` accepted, wrong output rejected, compile error caught, infinite loop halted with `Time Limit Exceeded` (`status_id: 5`); C (`50`) `2/2` accepted, wrong output rejected, compile error caught, infinite loop halted with `Time Limit Exceeded` (`status_id: 5`); unsupported `javascript` blocked fail-closed without HTTP.

### Artificial intelligence

- [x] Verify live Qwen3 8B Q4_K_M identity, digest, and generation. Verified on December 19, 2026 against local Ollama `0.40.11` (`http://127.0.0.1:11434`): `qwen3:8b`, SHA-256 digest `500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41`, `Q4_K_M`, `8.2B`, `gguf`, `context_length: 8192`, `think: false`, `temperature: 0`, `top_p: 0.9`, `top_k: 20`, `seed: 42`, `num_predict: 2048`. Exploratory CPU run (`size_vram: 0`, `llamacpp` runner, `6,679,691,263` bytes): normal deterministic synthetic case completed in `47,741 ms` (`500` prompt / `117` eval counts, valid schema, 0 injection signals); adversarial prompt-injection case completed in `39,039 ms` (`606` prompt / `180` eval counts). Formal latency benchmarking still requires documented NVIDIA CUDA hardware per J-6.
- [x] Implement and verify prompt-injection safeguards and strict structured rubric responses. `OllamaService` (`saras-eval-v2.0`, `saras-evidence-schema-v2.0`) separates trusted policy into Ollama `system` and `<trusted_rubric_state>` from sanitized `<untrusted_submission_data>` using a per-request 16-hex boundary, neutralizes boundary/chat-template tags and control characters, redacts sensitive keys and hidden test case I/O, sends a strict JSON Schema (`additionalProperties: false`) in `format`, rejects markdown fences/prose/array proposals/unexpected keys/non-numeric-JSON scores/oversized text, detects six injection signal categories, and causes `EvaluationOrchestratorService` to hold qualitative criteria in `NEEDS_REVIEW` (`score = null`, submission `flagged`) when signals appear. Verified in mocked tests (`Phase33SecurityAndConfigTest`, `Phase33ProvenanceAndGuardsTest`) and the live `qwen3:8b` adversarial run (all 6 signal categories detected, model proposed `0/5`, no prompt disclosure).
- [x] Preserve per-attempt evaluation provenance. Added append-only `ai_evaluation_attempts` (`2026_12_19_000001_create_ai_evaluation_attempts_and_provenance.php`, `AiEvaluationAttempt`, `ImmutableAiEvaluationAttemptBuilder`), snapshot fields on `ai_assessments` (`model_digest`, `attempt_count`, `provenance`), monotonic `attempt_number`, `trigger_source`, SHA-256 input/system/response hashes, `submission_file_hashes`, `rubric_id`/`rubric_version`, `parser_version`, `generation_settings`, `injection_signals`, `rejected_proposals`, `AuditLog` linkage, `GET /api/submissions/{id}/ai-attempts` (403 for students), `StudentResultVisibility` redaction, TypeScript types in [services.ts](../../client/src/api/services.ts), and database-level triggers plus restricted `saras_app` grants verified on MySQL 8.4.11.
- [x] Verify controlled execution activation end to end. Fail-closed defaults remain active in [saras.php](../../server-backend/config/saras.php) (`allow_synthetic_ai_inference = false`, `allow_live_synthetic_ai_http = false`, `allow_synthetic_sandbox_execution = false`, `allow_live_synthetic_sandbox_http = false`, `enable_expanded_oversight_authority = false`). Mocked tests reject unregistered HTTP requests, and live synthetic HTTP is gated to `APP_ENV=testing` plus loopback/Docker hosts. Controlled synthetic activation was verified live end to end across Ollama `qwen3:8b`, isolated MySQL 8.4.11, and Judge0 1.13.1.

### Final verification

- [x] Execute a live synthetic assessment pipeline with the applicable engines. Verified all four official competencies end to end on synthetic fixtures: Word (`10/10`, live `qwen3:8b` `12,342 ms`), Spreadsheet (`10/10`, `Sales Report`), Database (`10/10`, live isolated MySQL 8.4.11), and Programming (`10/10`, live Judge0 1.13.1 Python + live `qwen3:8b` `22,084 ms`), followed by Proctor confirmation (`CriterionScoringService`), official release (`ResultPdfController::releaseResults`), student AI redaction verification, and official PDF generation (`HTTP 200`, valid `%PDF-` header, `16,668` bytes).
- [x] Verify academic validation and release in synthetic Laravel API tests and browser journeys. Verified in `Phase33ProvenanceAndGuardsTest` and Edge 158 (`tests/browser/run-phase33.ps1`, 4/4 passed): full student upload -> pre-release denial -> Proctor review/release -> student released view + `%PDF-` download, independent Program Chair browser session, 2-worker concurrent session start `[201, 409]`, and 2-worker competing two-evaluator edit `[200, 409]`.
- [x] Close the applicable Phase 3.2 development verification gaps listed below (retaining institutional, hardware, and cross-action items explicitly marked open).
- [x] Update the standing traceability and security registers with the final Phase 3.3 evidence.
- [x] Record the Phase 3.3 closeout checkpoint. Commit `50bd31a` on December 19, 2026 includes the infrastructure, evaluation, browser tests and register updates following `40b027f`, `905fd17` and `22c2738`. The [institutional decisions](../requirements/INSTITUTIONAL_DECISIONS.md) still govern activation and further research.

## Completed Phase 3.3 checks (December 19, 2026)

| Check | Environment and command | Passed | Failed | Skipped | Assertions |
| --- | --- | ---: | ---: | ---: | ---: |
| Full Laravel regression (fail-closed default) | PHP 8.4.19, PHPUnit 11.5.56, in-memory SQLite. `php vendor/bin/phpunit --colors=never --do-not-cache-result`. | 162 | 0 | 18 | 1,416 |
| Live Docker sandbox regression (the 18 skipped tests) | PHP 8.4.19, PHPUnit 11.5.56, live `saras-runner:latest` (Python 3.12.13, OpenJDK 17.0.16, GCC 13.2.1) + isolated `mysql:8.4` (`8.4.11`). `SandboxEvaluationIntegrationTest` + `SandboxSecurityHardeningTest`. | 18 | 0 | 0 | 62 |
| Live MySQL 8.4.11 relational integration subset | Disposable `mysql:8.4` (`8.4.11`) container, PHPUnit 11.5.56 across Phase 3.1/3.2/3.3 workflow, auth, governance, provenance, rubric, normalization, and scope suites. | 46 | 0 | 0 | 487 |
| MySQL 8.4.11 DB-level audit protection & SQL sandbox | Disposable `mysql:8.4` (`8.4.11`) operational (`apply-audit-protection.sql` + `saras_app`) and isolated `mysql-eval` (`DatabaseSandboxService` correct/buggy/SLEEP/privilege/`LOAD_FILE`/cleanup). | 18 | 0 | 0 | Verified |
| Live Redis 7 queue, lock, recovery & reset contention | Disposable `redis:7-alpine`, `predis/predis` v3.8.2, `queue:work redis --once`, `saras:recover-stranded-submissions`, and 2-worker `/api/auth/reset-password` (`[200, 400]` + replay `400`). | 5 | 0 | 0 | Verified |
| Live Judge0 1.13.1 Python, Java, and C execution | Hardened `saras-judge0:1.13.1` (`docker/judge0.Dockerfile`), PostgreSQL 16, Redis 7. Accepted (`2/2`), wrong output, compile/syntax errors, TLE (`status_id: 5`), network block (`NET_BLOCKED`), unsupported language rejection. | 16 | 0 | 0 | Verified |
| Live Ollama Qwen3 8B + 4-competency synthetic E2E | Local Ollama `0.40.11` (`qwen3:8b`, `Q4_K_M`, digest `500a1f06...`, CPU `size_vram: 0`), live MySQL 8.4.11, live Judge0 1.13.1. Normal + 6-signal adversarial injection checks plus full 4-competency confirm/release/`%PDF-` flow. | 6 | 0 | 0 | Verified |
| Phase 3.3 Edge browser & two-worker concurrency suite | Edge 158, Vite, two Laravel PHP workers. `tests/browser/run-phase33.ps1` (Program Chair browser session, full student upload/review/release/PDF journey, concurrent session start `[201, 409]`, two-evaluator competing edit `[200, 409]`). | 4 | 0 | 0 | Verified |
| Phase 3.2 Edge browser & concurrent HTTP suite | Edge 158, Vite, two Laravel PHP workers. `tests/browser/run-phase32.ps1`. | 3 | 0 | 0 | Verified |
| Frontend Vitest | Node 24.11.1, Vitest 2.1.9. `node node_modules/vitest/vitest.mjs run`. | 23 | 0 | 0 | Verified |
| TypeScript & production build | `node node_modules/typescript/bin/tsc --noEmit` and `npm run build` (`vite build` 2,769 modules + `esbuild`). | 2 | 0 | 0 | Exit 0 |
| Python parsers | Python 3.14.0. `py -B -m unittest discover -s server-backend/scripts/parsers -p test_parse_xlsx.py -v`. | 3 | 0 | 0 | Verified |
| PHP syntax lint & Compose validation | `php -l` across `app`, `config`, `routes`, `database`, `tests` (178 files, 0 failed) and `docker compose config --quiet` (exit 0, zero warnings). | 179 | 0 | 0 | Verified |

## Local regression checks

On December 22, 2026, a local run against `50bd31a` exposed two failures. The root package lacked the documented `npm test` script. In the two-worker SQLite test, the second score confirmation returned HTTP 500 while inserting a final score. Both workers had read the same revision before SQLite granted a write lock.

The root package now runs Vitest with `npm test`. On SQLite, the scoring transaction reserves the writer before it reads the revision. The MySQL path still uses row locks. The [Phase 3.3 browser test](../../tests/browser/phase33-e2e.mjs) now reads the review again to check the winning score, evaluator and revision. The queue test uses a fake disk, and the browser scripts keep synthetic uploads and logs under `storage/framework/testing/`.

| Local check after fixes | Result |
| --- | --- |
| Node 24.11.1, Vitest 2.1.9, `npm test` | 23/23 in five files |
| `npm run check` and `npm run build` | Both passed. Vite 7.1.9 warned about the 1,738 kB minified JavaScript bundle. |
| PHP 8.4.19, PHPUnit 11.5.56, [isolated SQLite command](../guides/RUN_SARAS.md#laravel-and-document-parsers) | 162/162, 1,416 assertions. The [separate Docker run](#docker-sandbox-rerun) covers the other 18 tests. |
| Python 3.14.0, `python -B -m unittest discover -s server-backend/scripts/parsers -p "test_*.py" -v` | 3/3 XLSX tests |
| Edge 159, temporary SQLite and two PHP workers, `tests/browser/run-phase32.ps1` | 3/3, including concurrent password reset and score changes |
| Edge 159, temporary SQLite and two PHP workers, `tests/browser/run-phase33.ps1` | 4/4 on each of three consecutive runs, including the synthetic DOCX upload through PDF release. Each pair of competing confirmations returned 200 and 409, and the saved review matched the accepted request. |
| PHP syntax and Compose configuration | `php -l` passed on 180 tracked files under `app`, `bootstrap`, `config`, `database`, `routes` and `tests`. Docker Compose 5.3.1 passed `docker compose config --quiet`. |

### Docker sandbox rerun

On December 22, 2026, the working tree based on `50bd31a` passed **180 PHPUnit tests with 1,486 assertions** across two runs. Both runs used synthetic fixtures. The December 19 results for the operational MySQL integration suite, Redis, Judge0 and Ollama remain separate.

| Final run | Passed | Failed | Skipped | Assertions |
| --- | ---: | ---: | ---: | ---: |
| In-memory SQLite regression after the runner fix | 162 | 0 | 0 | 1,416 |
| [Docker sandbox script](../../tests/run-sandbox.ps1) | 18 | 0 | 0 | 70 |

Run `pwsh -NoProfile -File tests/run-sandbox.ps1` from the repository root. The [setup guide](../guides/RUN_SARAS.md#docker-sandbox-tests) lists the required images and extensions. This run used PHP 8.4.19, PHPUnit 11.5.56, Docker Engine 29.6.2 on Linux containers, MySQL 8.4.11 and `saras-runner:latest` with Python 3.12.13, OpenJDK 17.0.16 and GCC 13.2.1.

The 11 tests in `SandboxEvaluationIntegrationTest` covered correct and faulty SQL, Python, Java and C submissions, timeouts, network isolation and database cleanup. The seven tests in `SandboxSecurityHardeningTest` covered filesystem, process and memory limits, Docker socket isolation, MySQL port binding, restricted SQL access and error redaction.

The first run passed its original timeout check but left the synthetic loop running after the Docker client exited. The runner now stops the specific container on a client exception. The timeout test uses the supported three-second option and verifies that no runner for that PHPUnit process remains. The SQL tests now inspect the configured container and port, verify removal of both the temporary schema and user, and check for disclosure of the generated password.

Laravel used SQLite `:memory:` for application records. The script confirmed the disposable MySQL hostname at `127.0.0.1:57295` before running the suite. MySQL used a temporary filesystem and a dedicated bridge. Checks before and after the run found zero extra schemas and zero evaluation users. A final Docker check found zero test MySQL containers, test networks or programming runners. Neither run connected to the live SARAS database.

During commit review, the runner rejected a cached Laravel configuration and a shell without native command error handling before creating any containers. A repeat run on `127.0.0.1:64856` passed the same 18 tests and 70 assertions. The totals above count each test once.

## Completed Phase 3.2 checks

The December 10, 2026 Phase 3.2 report records the earlier baseline results below. Phase 3.2A carried that evidence forward. See [Phase 3.2 Report 10](../reports/SARAS_PHASE_3_2_VERIFICATION.md#report-10--test-and-build-results).

| Check | Environment and command | Passed | Failed | Skipped | Assertions |
| --- | --- | ---: | ---: | ---: | ---: |
| Full Laravel regression | PHP 8.4.19, PHPUnit 11.5.56, in-memory SQLite. From `server-backend`, `php -d auto_prepend_file=vendor/autoload.php vendor/bin/phpunit -c .phase32-phpunit.xml --do-not-cache-result --colors=never`. The temporary config matched `phpunit.xml` apart from the bootstrap workaround. | 143 | 0 | 18 | 1,279 |
| Targeted security and integrity | Same PHP and SQLite harness. Filtered to `Phase32AssessmentWorkflowTest`, `ScopeFeatureFlagsTest`, `FileParserServiceXlsxTest`, `SubmissionUploadSecurityTest`, `OfficialScoreNormalizationTest` and `ExamRubricApprovalTest`. Included in the full regression. | 26 | 0 | 0 | 182 |
| Relational integration subset | Same PHPUnit harness and a disposable MariaDB 10.4.32 schema. Filtered to Phase 3.2 workflow, rubric approval, official results, score normalization, scope flags and Phase 3.1 authentication and governance. | 37 | 0 | 0 | 394 |
| Frontend Vitest | Node 24.11.1, Vitest 2.1.9. `node node_modules/vitest/vitest.mjs run`. | 23 | 0 | 0 | Not reported |
| Browser and concurrent HTTP | Edge 158, Vite, two Laravel PHP workers and a temporary shared SQLite database. `pwsh -NoProfile -File tests/browser/run-phase32.ps1`. | 3 | 0 | 0 | Not reported |
| Python parsers | Python 3.14.0. `py -B -m unittest discover -s server-backend/scripts/parsers -p test_parse_xlsx.py -v`. | 3 | 0 | 0 | Not reported |
| PHP syntax | `php -l` across application, configuration, routing, database and tests. Counts refer to file checks. | 171 | 0 | 0 | Not applicable |

## Phase 3.2 obligation tracking (updated for Phase 3.3)

| Check | Phase 3.3 status and evidence | Remaining evidence (if open) |
| --- | --- | --- |
| MySQL 8 schema and state-transition compatibility | **Closed in Phase 3.3.** Disposable MySQL `8.4.11` passed migrations and 46/46 relational PHPUnit tests (487 assertions) plus DB-level audit triggers and restricted `saras_app` grants. | None for Phase 3.3 synthetic baseline. |
| Redis password-reset contention | **Closed in Phase 3.3.** Two PHP workers sharing live `redis:7-alpine` (`predis` v3.8.2) and restricted `saras_app` MySQL 8.4.11 returned `[200, 400]` on simultaneous reset plus `400` on replay. | Real SMTP mail delivery remains external infrastructure. |
| Concurrent assessment session creation | **Closed in Phase 3.3.** `AssessmentSessionController::complete` checks explicit `exam_id`; `Phase33ProvenanceAndGuardsTest` verified cross-exam start (`409`), upload (`403`), and completion (`403`) denial; `tests/browser/run-phase33.ps1` verified two-worker concurrent start returning `[201, 409]`. | None for Phase 3.3 synthetic baseline. |
| Multiple-evaluator academic score modification | **Closed in Phase 3.3.** `Phase33ProvenanceAndGuardsTest` verified Proctor vs authorized Dean stale revision (`409`), post-revocation (`403`), and post-release (`409`); `tests/browser/run-phase33.ps1` verified concurrent two-worker Proctor + Dean edits returning `[200, 409]`. | None for Phase 3.3 synthetic baseline. |
| Score modification versus academic confirmation | **Partially covered.** Separate and stale-revision API paths pass on SQLite and MySQL 8.4.11. | Overlap distinct edit and confirm writes concurrently on separate workers against MySQL 8 and verify final revision and audit. |
| Score modification versus official release | **Partially covered.** Release idempotence and post-release edit lock (`409`) verified on SQLite and MySQL 8.4.11. | Overlap simultaneous score edit and release requests across separate workers against MySQL 8. |
| Background grading versus academic confirmation | **Partially covered.** Redis grading lock, fail-closed execution, and recovery pass live. | Overlap live queued worker completion with concurrent Proctor confirmation and verify terminal state and audit. |
| Permission revocation during privileged operations | **Partially covered.** Immediate post-revocation denial (`403`) verified in `Phase33ProvenanceAndGuardsTest`. | Exercise simultaneous permission revocation and protected write in flight and verify live WebSocket revocation. |
| Redis worker timeout and duplicate-delivery behavior | **Closed in Phase 3.3.** Verified live on `redis:7-alpine`: duplicate delivery skipped under lock, `queue:work redis --once` completed `queued -> provisional`, and `saras:recover-stranded-submissions` recovered stranded work onto Redis. | None for Phase 3.3 synthetic baseline. |
| Java and C submission journeys | **Closed in Phase 3.3.** Live Judge0 1.13.1 (`saras-judge0:1.13.1`) verified accepted (`2/2`), wrong output, compile errors, and TLE (`status_id: 5`) separately for Python, Java, and C; 18/18 sandbox tests also passed on live Docker runners. | None for Phase 3.3 synthetic baseline. |
| Full browser upload, review, release and PDF workflows | **Closed in Phase 3.3.** `tests/browser/run-phase33.ps1` passed full student DOCX upload, pre-release denial, Proctor review/confirmation/release, student released results view, and `%PDF-` download in Edge 158; 4-competency synthetic pipeline verified end to end. | Optional multi-format UI click-through during institutional UAT. |
| Independent Program Chair browser verification | **Closed in Phase 3.3.** `tests/browser/run-phase33.ps1` verified an independent BSIT Program Chair Edge 158 session: scoped analytics and `/admin/audit` reads allowed, cross-unit CBA exam excluded, and privileged confirm/release/exam-create writes denied (`[403, 403, 403]`). | None for Phase 3.3 synthetic baseline. |
| Crash-created orphan-file reconciliation | **Closed in Phase 3.3.** Added `php artisan saras:reconcile-orphan-files` (`ReconcileOrphanSubmissionFilesCommand`, dry-run default, `--delete`, `--min-age-minutes=60`, `AuditLog` record) and verified in `Phase33ProvenanceAndGuardsTest` on SQLite and MySQL 8.4.11. | None for Phase 3.3 synthetic baseline. |
| Historical duplicate-submission inventory | **Pending separate authorization (J-8).** New uploads serialize and reject duplicates. | Obtain separate authorization and run a privacy-preserving read-only inventory against historical records. |
| Historical unpinned rubric evidence | **Pending separate authorization (J-8).** New submissions pin approved revisions. | Establish authoritative rubric history for historical rows before any proposed remediation. |
| Complete report acceptance walkthrough | **Pending institutional policy (J-4).** Reviewed report paths have API, frontend, and scoped-access tests. | Review every report surface, source field, release gate, and scoped access against institutionally approved reporting rules. |

## Live execution and institutional dependencies

All 18 Docker sandbox tests (`SandboxEvaluationIntegrationTest` and `SandboxSecurityHardeningTest`), disposable MySQL 8.4.11, Redis 7, hardened Judge0 1.13.1 (Python, Java, C), and local CPU Ollama `qwen3:8b` (`Q4_K_M`) ran and passed on December 19, 2026 using synthetic fixtures while keeping all runtime execution flags fail-closed by default.

Items that remain outside Phase 3.3 or pending hardware/institutional authority: formal NVIDIA CUDA GPU latency benchmarking for Qwen3 8B (J-6), real SMTP mail transport, institutional enrollment/student activation and academic scoring/ranking policies (J-4), live Reverb WebSocket revocation testing and cross-action concurrency stress tests, read-only historical database inventories (J-8), and formal Objective 4/5 research collection and ethics clearance (J-7). The [security register](../security/SECURITY_FINDINGS.md) tracks related risks.
