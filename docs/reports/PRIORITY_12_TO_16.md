# SARAS verification for Priorities 12 to 16

**23 December 2026. Production use remains on hold.** This engineering exercise used synthetic practice files and temporary services. It covers neither independent faculty validation nor student acceptance. The [operations guide](../guides/ISOLATED_OPERATIONS.md) gives repeatable steps.

## 12. AI feedback accuracy and consistency

The harness uploaded one complete and one partial practice answer per competency. Each received three local Qwen3 8B Q4_K_M evaluations. All 24 calls completed with the expected model digest and a recorded input and response digest. Each file had the same input hash across its three attempts. The 36 deterministic marks remained unchanged after every pass. The practice rubric awards no AI points.

| Competency | Full and partial points out of 20 | Distinct feedback texts in three full-credit attempts | Distinct texts in three partial attempts |
| --- | --- | ---: | ---: |
| Word processing | 20 and 12 | 3 | 2 |
| Spreadsheet | 20 and 14.4 | 2 | 1 |
| Database | 20 and 12 | 2 | 2 |
| Programming | 20 and 16 | 3 | 3 |

I reviewed the feedback and explanations against the known practice outcomes. All 12 full-credit responses recognized the passed criteria. The 12 partial-credit responses covered the principal deductions. Word feedback identified the heading and font problems. The spreadsheet responses consistently identified the three affected cells. Database responses mentioned the column specification, filter and order, but could have identified the column more precisely. Programming feedback covered zero and negative even values. One full-credit response described a program as fully functional, a broader claim than passing six cases supports. Review claims of general correctness before releasing feedback.

Seven of eight files received different feedback wording across attempts. Individual attempts took 21.3 to 48.3 seconds, averaging 32.9 seconds. Other local work overlapped this run. These timings do not predict classroom capacity. The identifier check looked for the demo IDs, email domain and 64-digit hexadecimal strings. Broader privacy review remains necessary.

Two partial code files include explanatory comments. These are known samples with a small number of controlled errors. Independent reviewers, an unseen set, formal quality measures and target hardware are still needed. Raw responses and notes remain in ignored local storage.

## 13. Production grading preparation

The Compose preflight used disposable values only. All seven missing-secret checks passed. The rendered configuration separates the application database, SQL grading service, application Redis and Judge0 Redis. The Judge0 worker, queue and PostgreSQL use an internal network. The API connects that network to a separate network with the application and grading worker. Judge0 submission networking remains off. The backend and queue worker require the pinned local model identity. The application’s expanded oversight privileges remain off.

An isolated PHPUnit test simulated staging and production with the synthetic switches enabled. Both refused SQL, local program execution, Judge0 and AI inference. No live service call was needed. The production Compose services were never started. The privileged Judge0 host configuration, network controls, approved execution path, model hardware, service outages and end-to-end staging evidence remain open. The rehearsal uses the local program runner. It does not certify a production Judge0 host.

## 14. Access control and private data

The gateway now binds to loopback. The development server excludes the private output folders, verification data and backend storage. The Docker build context excludes private packets and backup output. Deployment secrets must come from the operator. No credential rotation or institutional account changes took place.

The rehearsal checks cross-exam file access and inspection, hidden AI evidence, unreleased reports, grade confirmation and release permissions. The backend suite covers access scopes, changes to confirmed records, audit controls and stale reviews. Keep the [security findings register](../security/SECURITY_FINDINGS.md) open for institutional identity, concurrent permission changes, privileged containers, firewall review, credentials, audit administration, TLS, mail and WebSocket testing.

## 15. Backup and recovery

The earlier backup command could select a running Compose database, skip missing uploads and still announce completion. The replacement accepts an explicit consistent database snapshot and matching private storage tree. It verifies the archived contents before publishing a ZIP. Extraction requires the expected digest and an unused destination.

During review, a directory containing only Laravel's `.gitignore` passed the upload check. A regression test reproduced the error. The tool now requires a file under `private/submissions` and skips those placeholders. Git, both Docker build contexts and the Vite development server exclude generated backup ZIPs and partial archives even outside the default backup folder.

An isolated rehearsal restored eight submissions, eight totals, 36 criterion marks and eight original uploads into a separate empty MySQL container and file tree. File contents matched the original upload hashes. The extracted SQL matched the source bytes. MySQL made an inherited character set explicit in some restored column definitions. A separate column metadata check and comparison of the logical dumps after accounting for that specific spelling both passed. The source dump remained unchanged.

After the fix, packing took 1.416 seconds. Extraction, import and verification took 4.418 seconds, excluding container startup and negative tests. An additional archive test covered an empty dump, missing files, binary preservation, a wrong digest, an existing destination and an altered internal file. The generated ZIP is unencrypted. No live backup was created. Test encrypted off-site retention, permissions, access to restored records, queue reconciliation and rollback under the institution’s recovery objectives before going live.

## 16. Frontend performance and compatibility

The sign-in page now loads other pages on demand. The production entry script fell from 1,730,689 to 499,150 bytes, a 71.2% reduction. The final compressed entry was about 162 kB. The production build, configuration checks and server bundle syntax passed. The reduction measures initial JavaScript bytes only. Validate actual load time and navigation on the target laboratory computers.

An interrupted session check originally returned the user to sign-in during the roster rehearsal. The client now retries a temporary failure once. A second failure keeps protected records hidden and offers a keyboard-accessible retry on the requested route. Signing in or out clears the previous assessment session token.

### Browser delivery checks

| Check | Evidence |
| --- | --- |
| Protected data and session state | PASS. Edge 159 and Chrome 159 each signed in six staff roles and a student using isolated browser profiles. Both rejected replaced and logged-out tokens. The assigned reviewers could open their own rosters. Cross-room files and incomplete releases remained blocked. |
| Failure and recovery | PASS. Two deliberate HTTP 503 responses kept the student on the requested route and hid all submission rows. Both browsers activated Retry session check with Enter and restored the correct dashboard. |
| Layout and copy | PASS. The recovery screen fit a 390-pixel viewport. At 390, 768 and 1440 pixels, both browsers showed one queued file with tracking and three pending rows without horizontal page overflow. The error message names the failed check and the next action. |
| Visual direction | PASS. Energy 1, rhythm 1, motion 1. The new recovery view follows the existing error screen and uses one blue action on white. The existing loading mark identifies SARAS while route modules load. No new graphic assets or decorative motion were added. |
| Controls and evidence | PASS. The retry uses a native button with a visible focus outline and a minimum height of 44 pixels. Its white text on SARAS blue exceeds 4.5 to 1 contrast. The page shows no cached grade or simulated success. |

These two desktop browsers share Chromium. Independent browser engines, physical phones and laboratory network conditions remain unverified.

## Regression evidence

TypeScript, all 57 Vitest tests, the three Python parser tests and all 262 PHPUnit tests passed. PHPUnit recorded 1,695 assertions. The isolated database check found zero extra schemas and zero evaluation users after the suite. Use the [pilot checklist](../guides/PILOT_ACCEPTANCE.md) after institutional authorization. Keep real student data and official decisions outside these rehearsals.
