# Development verification matrix

## Phase 3.3 acceptance checklist

On December 19, 2026, the full Laravel PHPUnit regression on PHP 8.4.19, PHPUnit 11.5.56, and in-memory SQLite (`php vendor/bin/phpunit --colors=never --do-not-cache-result`) finished with 160 passed, 0 failed, and 18 skipped (1,403 assertions). The 18 skips are the Docker-dependent sandbox suites. Frontend Vitest (`node node_modules/vitest/vitest.mjs run`) passed 23 tests across 5 files, TypeScript (`node node_modules/typescript/bin/tsc --noEmit`) exited 0, Python parser tests (`py -B -m unittest discover -s server-backend/scripts/parsers -p test_parse_xlsx.py -v`) passed 3 tests, and static `docker compose config --quiet` exited 0 (with an obsolete `version` attribute warning). An exploratory live synthetic smoke check against local Ollama `0.40.11` (`qwen3:8b`, `Q4_K_M`) also passed on CPU (`size_vram: 0`).

### Phase 3.2A closeout

- [x] Preserve Phase 3.2 changes and create local checkpoint `3452f11`.
- [x] Restore the 29 requirements and security findings in `f17c7f1`. [Requirements](../requirements/TRACEABILITY_MATRIX.md) · [Security findings](../security/SECURITY_FINDINGS.md)

### Infrastructure

- [ ] Verify Docker environment and harden Docker services. Static `docker compose config --quiet` exits 0 (obsolete `version` warning), but the Docker Desktop Linux engine pipe (`//./pipe/dockerDesktopLinuxEngine`) was still missing on December 19, 2026. On Windows, open Docker Desktop and wait for the Linux engine, then run `docker info`.
- [ ] Verify MySQL 8 compatibility on a disposable instance.
- [ ] Verify Redis workers, duplicate delivery, and recovery.
- [ ] Verify database-level audit protection with restricted application credentials.

### Deterministic evaluation

- [x] Verify DOCX extraction and XLSX formula, cache, and literal evidence on synthetic parser fixtures.
- [ ] Verify isolated MySQL 8 SQL execution and limits. `DatabaseSandboxService` now also sets MySQL 8 `max_execution_time` alongside MariaDB `max_statement_time` and gates `isAvailable()` behind `allow_synthetic_sandbox_execution`, but live container verification awaits Docker Desktop.
- [ ] Verify live Judge0 execution and resource limits separately for Python, Java, and C. `Judge0Service` now enforces the Python/Java/C allowlist, `enable_network: false`, bounded CPU/wall/memory/process/file-size limits, `X-Auth-Token`, stray-request protection, and redacted failure logs (verified via mocked HTTP tests in `Phase33SecurityAndConfigTest`); live execution awaits Docker Desktop.

### Artificial intelligence

- [x] Verify live Qwen3 8B Q4_K_M identity, digest, and generation. Verified on December 19, 2026 against local Ollama `0.40.11` (`http://127.0.0.1:11434`): `qwen3:8b`, SHA-256 digest `500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41`, `Q4_K_M`, `8.2B`, `gguf`, `context_length: 8192`, `think: false`, `temperature: 0`, `top_p: 0.9`, `top_k: 20`, `seed: 42`, `num_predict: 2048`. Exploratory CPU run (`size_vram: 0`, `llamacpp` runner, `6,679,691,263` bytes): normal deterministic synthetic case completed in `47,741 ms` (`500` prompt / `117` eval counts, valid schema, 0 injection signals); adversarial prompt-injection case completed in `39,039 ms` (`606` prompt / `180` eval counts). Formal latency benchmarking still requires documented NVIDIA CUDA hardware per J-6.
- [x] Implement and verify prompt-injection safeguards and strict structured rubric responses. `OllamaService` (`saras-eval-v2.0`, `saras-evidence-schema-v2.0`) separates trusted policy into Ollama `system` and `<trusted_rubric_state>` from sanitized `<untrusted_submission_data>` using a per-request 16-hex boundary, neutralizes boundary/chat-template tags and control characters, redacts sensitive keys and hidden test case I/O, sends a strict JSON Schema (`additionalProperties: false`) in `format`, rejects markdown fences/prose/array proposals/unexpected keys/non-numeric-JSON scores/oversized text, detects six injection signal categories, and causes `EvaluationOrchestratorService` to hold qualitative criteria in `NEEDS_REVIEW` (`score = null`, submission `flagged`) when signals appear. Verified in mocked tests (`Phase33SecurityAndConfigTest`, `Phase33ProvenanceAndGuardsTest`) and the live `qwen3:8b` adversarial run (all 6 signal categories detected, model proposed `0/5`, no prompt disclosure).
- [x] Preserve per-attempt evaluation provenance. Added append-only `ai_evaluation_attempts` (`2026_12_19_000001_create_ai_evaluation_attempts_and_provenance.php`, `AiEvaluationAttempt`, `ImmutableAiEvaluationAttemptBuilder`), snapshot fields on `ai_assessments` (`model_digest`, `attempt_count`, `provenance`), monotonic `attempt_number`, `trigger_source`, SHA-256 input/system/response hashes, `submission_file_hashes`, `rubric_id`/`rubric_version`, `parser_version`, `generation_settings`, `injection_signals`, `rejected_proposals`, `AuditLog` linkage, `GET /api/submissions/{id}/ai-attempts` (403 for students), and `StudentResultVisibility` redaction. Database-level write restrictions remain under the MySQL 8 infrastructure item.
- [ ] Verify controlled execution activation end to end. Fail-closed defaults remain active (`allow_synthetic_ai_inference = false`, `allow_live_synthetic_ai_http = false`, `allow_synthetic_sandbox_execution = false`, `allow_live_synthetic_sandbox_http = false`). Mocked calls reject unregistered HTTP requests, and live synthetic HTTP is gated to `testing` plus loopback/Docker hosts. Controlled live Ollama activation (including optional digest/quantization verification) is verified; live Judge0 and MySQL 8 activation remain open pending Docker Desktop.

### Final verification

- [ ] Execute a live synthetic assessment pipeline with the applicable engines.
- [x] Verify academic validation and release in synthetic Laravel API tests. The live worker and full browser journey remain open.
- [ ] Close the applicable Phase 3.2 verification gaps listed below.
- [ ] Update the standing traceability and security registers with the final Phase 3.3 evidence.
- [ ] Create a reviewed Phase 3.3 closeout checkpoint. Commit `40b027f` is an interim Ollama timeout and diagnostics checkpoint.

The December 10, 2026 Phase 3.2 report records the results below. Phase 3.2A carries the evidence forward. SQLite, targeted PHPUnit, and MariaDB include overlapping tests. Browser, API, parser, and build checks cover different surfaces. See [Phase 3.2 Report 10](../reports/SARAS_PHASE_3_2_VERIFICATION.md#report-10--test-and-build-results).

## Completed Phase 3.2 checks

| Check | Environment and command | Passed | Failed | Skipped | Assertions |
| --- | --- | ---: | ---: | ---: | ---: |
| Full Laravel regression | PHP 8.4.19, PHPUnit 11.5.56, in-memory SQLite. From `server-backend`, `php -d auto_prepend_file=vendor/autoload.php vendor/bin/phpunit -c .phase32-phpunit.xml --do-not-cache-result --colors=never`. The temporary config matched `phpunit.xml` apart from the bootstrap workaround. | 143 | 0 | 18 | 1,279 |
| Targeted security and integrity | Same PHP and SQLite harness. Filtered to `Phase32AssessmentWorkflowTest`, `ScopeFeatureFlagsTest`, `FileParserServiceXlsxTest`, `SubmissionUploadSecurityTest`, `OfficialScoreNormalizationTest` and `ExamRubricApprovalTest`. Included in the full regression. | 26 | 0 | 0 | 182 |
| Relational integration subset | Same PHPUnit harness and a disposable MariaDB 10.4.32 schema. Filtered to Phase 3.2 workflow, rubric approval, official results, score normalization, scope flags and Phase 3.1 authentication and governance. | 37 | 0 | 0 | 394 |
| Frontend Vitest | Node 24.11.1, Vitest 2.1.9. `node node_modules/vitest/vitest.mjs run`. | 23 | 0 | 0 | Not reported |
| Browser and concurrent HTTP | Edge 158, Vite, two Laravel PHP workers and a temporary shared SQLite database. `pwsh -NoProfile -File tests/browser/run-phase32.ps1`. | 3 | 0 | 0 | Not reported |
| Python parsers | Python 3.14.0. `py -B -m unittest discover -s server-backend/scripts/parsers -p test_parse_xlsx.py -v`. | 3 | 0 | 0 | Not reported |
| PHP syntax | `php -l` across application, configuration, routing, database and tests. Counts refer to file checks. | 171 | 0 | 0 | Not applicable |

TypeScript passed with `node node_modules/typescript/bin/tsc --noEmit`. The production build passed using the installed Vite and esbuild binaries. The full commands and the build advisory are in [Phase 3.2 Report 10](../reports/SARAS_PHASE_3_2_VERIFICATION.md#report-10--test-and-build-results).

The Edge test reached the four role surfaces and the assigned Proctor roster. The other two harness tests made concurrent HTTP requests to real Laravel workers. Password reset allowed one use and rejected the other use and its replay. Criterion editing accepted one revision and rejected the competing stale revision. The criterion requests used the same evaluator identity.

## Outstanding Phase 3.2 obligations

| Check | Phase 3.2 evidence | Evidence needed to close |
| --- | --- | --- |
| MySQL 8 schema and state-transition compatibility | SQLite and MariaDB 10.4.32 passed the reported cases. | Record the version of a dedicated MySQL 8 instance and run migrations and release, authorization, audit and state-transition regressions there. |
| Redis password-reset contention | Two workers shared a database-backed SQLite cache. | Run simultaneous requests with one shared Redis cache and lock backend. Record both outcomes and replay. |
| Concurrent assessment session creation | Upload/completion API tests cover missing, wrong, and matching tokens. On December 19, 2026, `Phase33ProvenanceAndGuardsTest` also verified cross-exam session start (409), upload (403), and completion with mismatched `exam_id` (403) denial, and `AssessmentSessionController::complete` now checks an explicit `exam_id`. | Exercise simultaneous starts on separate workers against MySQL 8 and verify the resulting active-session cardinality. |
| Multiple-evaluator academic score modification | One evaluator identity made concurrent edits through two workers in Phase 3.2. On December 19, 2026, `Phase33ProvenanceAndGuardsTest` verified sequential competition between an assigned Proctor and an authorized Dean sharing the same `review_revision` (second edit returned 409) plus post-release block (409) and post-revocation block (403) on SQLite. | Overlap two independently authorized evaluators concurrently across separate workers on MySQL 8. |
| Score modification versus academic confirmation | Individual editing and confirmation paths have API coverage. | Overlap the write actions on distinct workers and verify the final revision, score, confirmation and audit. |
| Score modification versus official release | Release idempotence and stale edit have separate regressions. | Overlap the actions and verify the released record remains consistent with its authorized score revision. |
| Background grading versus academic confirmation | Fail-closed execution and protected recovery have synthetic regression coverage. | Overlap confirmation with an actual grading worker and verify the terminal state and audit. |
| Permission revocation during privileged operations | Scope-denial tests cover default and explicitly authorized configurations. | Exercise concurrent revocation and a protected write, then document the transaction boundary and outcome. |
| Redis worker timeout and duplicate-delivery behavior | The manual recovery command checks job age and state, the grading lock and the recovery allowance. | Exercise timeout, interruption, duplicate delivery and recovery with workers sharing the intended Redis and relational backends. |
| Java and C submission journeys | Scope recognizes both single-file formats. The live programming sandbox suite was skipped. | Run Java and C through submission and queued evaluation with isolated services. Record accepted and failure outcomes for each language. |
| Full browser upload, review, release and PDF workflows | Edge covered sign-in and the assigned Proctor roster. PHP/API tests exercise selected workflow steps. | Run the complete browser journeys for the supported formats, including denied access before release. |
| Independent Program Chair browser verification | Edge exercised Dean sign-in. Backend tests cover scoped oversight. | Use an independent Program Chair browser session to verify allowed reads and denied privileged actions. |
| Crash-created orphan-file reconciliation | The request cleans files it records when persistence fails. An abrupt stop between file write and database commit remains possible. | Reproduce an interrupted write with synthetic data and verify reconciliation leaves all referenced files intact. |
| Historical duplicate-submission inventory | The schema can hold duplicate historical rows. The current upload path serializes and rejects new duplicate submissions. | Obtain separate authorization and run a privacy-preserving read-only inventory to establish the historical baseline. |
| Historical unpinned rubric evidence | New submissions pin approved revisions. Some historical submissions have no pin. | Establish authoritative rubric history for those submissions before any proposed remediation. |
| Complete report acceptance walkthrough | The reviewed report paths have targeted API and rendering checks. | Review every report surface, source field, release gate and scoped access with synthetic cases and the institution’s approved reporting rules. |

## Live execution and institutional dependencies

Docker Desktop's Linux engine was unavailable during the Phase 3.2 run. The 18 skips were 11 cases in `SandboxEvaluationIntegrationTest` and 7 in `SandboxSecurityHardeningTest`. Their tests refer to the prior programming and MariaDB evaluation runners. When the authoritative Judge0 and MySQL 8 designs replace those runners, retain coverage for the same security properties with eligible synthetic fixtures. See [sandbox integration tests](../../server-backend/tests/Feature/SandboxEvaluationIntegrationTest.php) and [sandbox hardening tests](../../server-backend/tests/Feature/SandboxSecurityHardeningTest.php).

Live engine isolation, live Qwen3 8B identity and structured output, database-level audit write restrictions, and Docker image and worker checks remain open. Real mail transport and student activation require separate infrastructure and an institutional enrollment policy. Historical data inventory and formal research collection require separate authorization. The [security register](../security/SECURITY_FINDINGS.md) tracks related risks.
