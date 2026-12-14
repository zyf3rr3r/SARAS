# Development verification matrix

## Phase 3.3 acceptance checklist

Targeted PHPUnit verification on PHP 8.4.19 and SQLite passed 35 tests with 234 assertions. The filter covered DOCX/XLSX parsers, official results, Phase 3.2 workflow, AI reliability, and Ollama configuration. A separate Ollama configuration run after the HTTP guard change passed 3 tests with 8 assertions. These suites overlap. Neither run used live model inference.

### Phase 3.2A closeout

- [x] Preserve Phase 3.2 changes and create local checkpoint `3452f11`.
- [x] Restore the 29 requirements and security findings in `f17c7f1`. [Requirements](../requirements/TRACEABILITY_MATRIX.md) · [Security findings](../security/SECURITY_FINDINGS.md)

### Infrastructure

- [ ] Verify Docker environment and harden Docker services. Docker Compose is installed, but the Docker Desktop Linux engine pipe is missing. On Windows, open Docker Desktop and wait for the Linux engine, then run `docker info`.
- [ ] Verify MySQL 8 compatibility on a disposable instance.
- [ ] Verify Redis workers, duplicate delivery, and recovery.
- [ ] Verify database-level audit protection with restricted application credentials.

### Deterministic evaluation

- [x] Verify DOCX extraction and XLSX formula, cache, and literal evidence on synthetic parser fixtures.
- [ ] Verify isolated MySQL 8 SQL execution and limits.
- [ ] Verify live Judge0 execution and resource limits separately for Python, Java, and C.

### Artificial intelligence

- [ ] Verify live Qwen3 8B Q4_K_M identity, digest, and generation. The last local Ollama startup returned access denied.
- [ ] Implement and verify prompt-injection safeguards and strict structured rubric responses. Prior mocked response tests cover only the existing contract.
- [ ] Preserve per-attempt evaluation provenance.
- [ ] Verify controlled execution activation end to end. The Phase 3.2 default remains closed. Mocked Ollama calls also reject unregistered HTTP requests.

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
| Concurrent assessment session creation | The upload/completion API tests cover missing, wrong and matching tokens. | Exercise simultaneous starts on separate workers, verify the resulting active-session cardinality, and exercise the cross-exam denial path. |
| Multiple-evaluator academic score modification | One evaluator identity made concurrent edits through two workers. | Use two independently authorized evaluators against the same revision. Record both responses and the stored adjustment. |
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
