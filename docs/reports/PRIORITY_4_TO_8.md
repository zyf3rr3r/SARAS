# SARAS verification for Priorities 4–8

**December 23, 2026 · Ready for an isolated practice session. Hold production use.**

This run used synthetic work, in-memory SQLite and new pairs of temporary MySQL containers. Each rehearsal checked both MySQL hostnames before migrating or accepting traffic. Browser tests used a separate profile and a loopback application. Only the local grading model was shared with the open practice session. No live database, production endpoint or real student account was used.

## Priority 4 · Submission and tracking reliability

The dashboard opens the selected exam and competency for new work. After an upload, **Track** opens the exact submission. The upload tab shows the stored file name and tracking link. After release, **View result** opens the competency. Dashboard labels and exam rules use the allowed extensions returned by the exam API.

| Check | Observed result |
| --- | --- |
| Interrupted request | The test proxy returned HTTP 503 before passing the Word upload to Laravel. No record existed. The selected file remained available for retry. |
| Lost receipt | The proxy replaced the successful response with HTTP 502. The client found one saved file for that student, exam and competency and opened its tracking page. |
| Automatic updates | Edge verified 0%, 25%, 50%, 75% and 100% progress, four provisional scores, two and four confirmations, then release. At 390 and 1440 pixels, the dashboard matched the API with no horizontal overflow. |
| Unavailable records | A failed manual refresh showed a retry message. No empty submission rows or progress appeared. A retry restored all four records. |
| Session end and expiry | All ten ended assessment sessions rejected further submissions. A separate SQLite test advanced the application clock past the login token lifetime. The expired request created no record and signing in again restored access. |
| Worker failure | The failure handler ran on an uploaded DOCX. The student saw a saved file with no score. Two recovery passes dispatched one job and preserved the original bytes. |
| Confirmation and release | The proctor confirmed all four criteria sets. Old review revisions were rejected. Tracking continued after confirmation and showed the official score after release. Fresh attempts to change released scores were rejected. |

The dashboard and tracking list check every 15 seconds while visible. The detail page checks every five seconds until official release and accepts grading notifications. A hidden page checks again when it becomes visible. These intervals describe the client schedule. The server may still be processing a grading transaction.

The student journey uses the browser for login, Word upload, recovery, tracking and dashboard verification. The other three uploads, proctor actions and PDF requests run through the authenticated API. All four complete submissions scored **20/20**. The checks used real file parsers, the isolated MySQL evaluator and the Python runner. The local model completed its assessments. The practice rubric assigns all 80 points to deterministic criteria.

## Priority 5 · Concurrent examination

One local run used ten student accounts across two exams, four separate PHP development servers, and a shared temporary application database. The students submitted one competency per round. Grading stayed paused during this measurement. All 40 unique files reached the queue in **12.847 seconds**, or **3.11 accepted uploads per second**. Ten duplicate retries returned HTTP 409. Every account listed exactly its own four files.

| Operation | Requests | Median | p95 | Maximum |
| --- | ---: | ---: | ---: | ---: |
| Login | 10 | 2,442 ms | 3,698 ms | 3,698 ms |
| List exams | 10 | 1,998 ms | 3,037 ms | 3,037 ms |
| Start session | 10 | 2,078 ms | 2,143 ms | 2,143 ms |
| Upload | 40 | 1,953 ms | 3,128 ms | 3,926 ms |
| Duplicate rejection | 10 | 1,489 ms | 2,496 ms | 2,496 ms |
| List submissions | 10 | 2,308 ms | 2,585 ms | 2,585 ms |
| Student summary | 10 | 3,045 ms | 3,626 ms | 3,626 ms |
| End session | 10 | 2,114 ms | 3,021 ms | 3,021 ms |
| Ended session rejection | 10 | 2,025 ms | 2,259 ms | 2,259 ms |

Durations include the HTTP round trip and response handling. The script uses nearest-rank percentiles. For ten requests p95 is the maximum. This single run used small fixtures on loopback. It cannot establish classroom capacity or grading throughput.

A separate overlap run kept the grading worker active. During Word evaluation the API rejected premature release in 530 ms, accepted another login and a Spreadsheet submission, and rejected a duplicate. Both files scored 20/20. Word had one audit event per grading stage.

In the final student rehearsal, one worker processed four already queued files in sequence with local CPU inference. The reviewer API first showed provisional marks at the following elapsed times.

| File | Points | Elapsed since worker start |
| --- | ---: | ---: |
| Word | 20/20 | 37 s |
| Spreadsheet | 20/20 | 68 s |
| Database | 20/20 | 95 s |
| Python | 20/20 | 128 s |

The 128 seconds cover the full four-file queue. These cumulative observations include polling delay and exclude the time a reviewer takes to approve and release marks.

## Priority 6 · Roles and grade confidentiality

- Two students could not view each other's summaries or PDFs. Both were denied confirmation and release. Before release the four competency PDFs and the overall PDF were unavailable.
- Proctor and faculty opened separate five-student rosters in Edge. Each could review the assigned submission. Cross-exam review and release failed, as did release of an incomplete result.
- Admin and EDP could view the sample users. Program Chair and Dean could read scoped analytics with no unreleased marks and could not list users. None of these four accounts could confirm or release marks under the seeded permissions.
- All four released competency sheets and the overall report returned PDF content with a valid header and end marker. Visual report approval remains with the reviewer.
- The regression suite covers data redaction, grade history, stale revisions, login replacement, assignment boundaries and runner isolation. Confirmed records are protected from automatic regrading and stale edits. Authorized academic adjustments before release remain subject to existing permissions and history rules.

## Priority 7 · Acceptance

The student and staff rehearsals passed with synthetic accounts. **No student or faculty member has signed off through this exercise.** Use the [acceptance worksheet](../guides/PILOT_ACCEPTANCE.md) for the two rooms, record independent rubric marks, compare each deduction and inspect the reports. Follow [institutional and ethics requirements](../requirements/INSTITUTIONAL_DECISIONS.md) before participant research.

## Priority 8 · Production readiness

The local preflight rendered Compose with disposable inputs, checked separate database hosts and Redis queue settings, built the production client, and bundled and syntax-checked the Node server. Vite reported a 1,730,465-byte entry script (about 436 kB gzip), above its 500 kB warning threshold. Check page load time on lab machines. This check starts no stack and runs no migration.

**Keep production use on hold.** The following work remains.

1. Establish the approved production grading path. [Programming](../../server-backend/app/Services/ProgrammingSandboxService.php), [SQL](../../server-backend/app/Services/DatabaseSandboxService.php) and [local model inference](../../server-backend/app/Services/OllamaService.php) have explicit testing-only guards. Keep them intact. Verify the approved Judge0 integration, isolated SQL execution and model evidence in an authorized staging environment.
2. Obtain faculty and student acceptance, independent scoring evidence and institutional decisions on identity, thresholds, weighting, retakes, late work and resubmission.
3. Agree on a target class size and acceptable upload and grading times. Repeat with representative file sizes, concurrent workers, real lab networking and target hardware. Measure time to drain the queue, failure recovery and sustained use.
4. Verify production secrets, TLS, database grants, protected audit records, backup restoration, release rollback, mail delivery, Reverb access changes and worker monitoring. Track the remaining items in the [security register](../security/SECURITY_FINDINGS.md).

## Repeat the checks

See the [practice guide](../guides/ISOLATED_DEMO.md#rehearse-without-changing-the-open-practice-session) and [isolated PHP setup](../guides/RUN_SARAS.md#isolated-tests). Keep the interactive demo running for the two model-backed checks.

| Check | Result |
| --- | --- |
| `npm run check` and `npm test` | TypeScript passed. 52 client tests passed. |
| PHP tests excluding the two Docker classes | 194 tests, 1,513 assertions passed against SQLite in memory. |
| `pwsh -NoProfile -File tests/run-sandbox.ps1` | 21 tests, 105 assertions passed. MySQL had zero extra schemas and evaluation users before and after. |
| `npm run demo:load` and `npm run demo:concurrency` | Ten-student intake and the separate worker overlap check passed. |
| `npm run demo:journey` and `npm run demo:staff` | Student journey and six staff logins passed. |
| `npm run check:readiness` | Configuration and build passed with the bundle warning above. |

The 267 automated tests count the client and both PHP suites. Browser rehearsals and load checks are additional. The [40-submission grading accuracy retest](PRIORITY_3_1_RETEST.md) is separate evidence from Priority 3.1.
