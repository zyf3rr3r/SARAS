# SARAS practice environment

Use synthetic records and the supplied files. Open Docker Desktop with Linux containers, then run this from the repository root.

```powershell
npm run demo
```

Leave that terminal open. When it prints the address, open [SARAS Demo](http://127.0.0.1:43100) in a private browser window. The launcher writes the shared practice password to [accounts.txt](../../.tmp_verify/demo/accounts.txt) on your computer. It changes at every start. You can sign in while the worker grades the four startup samples.

## Choose an account

| Sign in with | What you can try |
| --- | --- |
| `2026-00001` or `2026-00002` | Take Exam A in Demo Lab A. |
| `2026-00003` or `2026-00004` | Take Exam B in Demo Lab B. |
| `2026-00005` | View the student side of the four startup submissions in Exam A. |
| `proctor@saras.example.test` | Review Exam A, confirm provisional scores and release completed results. |
| `faculty@saras.example.test` | Review Exam B using the faculty alias for a proctor. |
| `program_chair@saras.example.test` | Inspect BSIT analytics and audit records. |
| `dean@saras.example.test` | Inspect department analytics and audit records. |
| `edp@saras.example.test` or `admin@saras.example.test` | Manage exams, users and room assignments. |

The program chair and dean have read-only oversight. Sign out before switching roles or use separate browser profiles. Each account permits one active login.

## Test the complete workflow

1. Sign in as `2026-00001`, select **Start assessment** and use the files under [complete](../../.tmp_verify/demo/uploads/complete). Each exam has four enabled competencies, an approved version 1 rubric and a deadline 24 hours after launch.
2. Submit one file per competency. Choose one programming language. To compare results, use `2026-00002` and the [practice](../../.tmp_verify/demo/uploads/practice) files, which contain omissions or mistakes.
3. Check [startup grading results](http://127.0.0.1:43100/__demo). The launcher uses the student login, assessment session and upload API for `2026-00005`. It checks the saved scores, rubric evidence and local model responses. Leave several minutes for all four files on CPU. Refresh the page to see progress.
4. Sign in as the proctor and review the submissions. Confirm each competency, select **Preview and release**, check all scores and choose **Confirm release**. Sign back in as the student to inspect the report and download the PDF.

| Competency | Complete file | Checks | Points |
| --- | --- | --- | --- |
| Word processing | `SARAS_Test07_Complete.docx` | Title, Objectives heading, body font, footer page field and 300-word minimum | 20 |
| Spreadsheet | `SARAS_Spreadsheet_Test01_Correct.xlsx` | Sales Report worksheet, headers, five rows, line totals and grand total | 20 |
| Database | `SARAS_SQL_Test01_Correct.sql` | Table, schema, rows, selected columns, filtering and ordering | 20 |
| Programming | `SARAS_Programming_01_Correct.py`, `.java` or `.c` | Syntax, function signature and six executable cases | 20 |

The startup check uses Python for programming. All 80 points come from deterministic checks. Local Qwen3 8B supplies feedback. Only a human reviewer can confirm and release results.

## Repeat the Priority 2 workflow

Use a fresh session. Wait for [all four startup checks](http://127.0.0.1:43100/__demo) to pass, then run this in a second terminal.

```powershell
npm run demo:workflow
```

The test signs in as every role, which replaces any other sign-in for those accounts. It uses the complete files for `2026-00002` and the practice files for `2026-00004`. It checks all eight grades against the answer key before confirming and releasing results in the demo. The test expects both accounts to be unused. It leaves `2026-00001` and `2026-00003` available for manual practice.

The reports, assessment sheets, room signs, grade rosters and `scores.json` are in `.tmp_verify/demo/results/`. These local copies remain after shutdown and a later run can replace them. With PyMuPDF installed, run `python -B tests/demo/verify_pdfs.py` to compare the downloaded documents with the released records.

Run `npm run demo:concurrency` while the demo is running to check administrative changes and overlapping requests during AI grading. It reuses the demo's Ollama process and starts its own worker and two temporary databases. It discards that copy when the check finishes.

See the [Priority 2 verification report](../reports/PRIORITY_2_WORKFLOW.md) for the checked scores, release restrictions and limits of these tests.

## Rehearse without changing the open practice session

Run these from the repository root. Each rehearsal uses fresh temporary databases and removes them on exit. The rehearsal roster assigns students 1 through 5 to Exam A and 6 through 10 to Exam B. The interactive demo keeps its five original accounts. Run one rehearsal at a time for comparable timing.

| Command | What it checks |
| --- | --- |
| `npm run demo:load` | Ten students sign in through four loopback PHP servers. Each submits all four files, retries a duplicate and finishes the session. The worker stays off so this measures acceptance into the queue. |
| `npm run demo:classroom -- 10` | Four workers process 40 synthetic files. See [grading and release checks](GRADING_AND_RELEASE_CHECKS.md) for the larger stages, resource requirements and measurements. |
| `npm run demo:staff` | Edge or Chromium checks six staff accounts, student dashboard widths, session recovery, access to files across exams and restricted grading actions. |
| `npm run demo:staff:chrome` | Repeat the same checks in an installed Google Chrome browser with a fresh profile. |
| `npm run demo:feedback` | Start a separate loopback Ollama process using the installed model. Check three feedback attempts on each of eight practice submissions, including the original criterion marks and model provenance. |
| `npm run demo:recovery` | Use PowerShell 7.2 or newer to package a database snapshot and the matching private upload tree. Restore to a new container and compare the records and file hashes. |
| `npm run demo:journey` | After the interactive demo passes its startup checks, this command borrows its local model. It opens a temporary browser, interrupts one upload, loses one receipt, grades all four files, confirms and releases results, and verifies five PDF responses. The terminal prints the screenshot directory under `.tmp_verify/demo`. |
| `npm run check:readiness` | Render the Compose configuration with temporary inputs and build the production client and Node bundle in a temporary directory. No service starts. |

The browser scripts look for Edge and Chrome in the standard Windows install directories, or Chromium and Google Chrome under `/usr/bin` on Linux. Keep the interactive demo running until `demo:journey` finishes. The staff, recovery and feedback checks work without an interactive demo. For manual review, use the [acceptance walkthrough](PILOT_ACCEPTANCE.md). See the [operations guide](ISOLATED_OPERATIONS.md) and [verification results](../reports/PRIORITY_12_TO_16.md).

## Check grading accuracy

Run this command from the repository root with Docker Desktop running and the local images listed below. You can leave an existing practice session open. This test starts its own temporary copy and needs no Ollama process.

```powershell
npm run demo:accuracy
```

Ten synthetic students upload four files each. The runner checks the 180 rubric marks against an answer key written before grading. It also runs the SQL queries with two extra students and the programs with five extra inputs. Those extra runs leave the rubric marks unchanged.

The command prints a directory under `.tmp_verify/accuracy/` containing the files, `key.json` and `results.json`. An exit code of 1 with a saved results file indicates grading differences or a cleanup error. Check the terminal output. A run that stops before saving results is incomplete.

To reuse the original Priority 3 submissions, run `npm run demo:accuracy -- --replay <run-id>`. Replace `<run-id>` with the 16-character directory name from a completed standard run. The replay checks the saved file hashes, applies the current answer key and writes to a new directory. Keep the original files and results together.

For the second set, extract the faculty and coordinator archives from the same packet into one private folder under `outputs`. For packet P9.2, run `npm run demo:accuracy -- --packet SARAS-P9.2`. The runner verifies the frozen key and each original file before upload. It checks all six programming returns per file and writes fresh results under `.tmp_verify/accuracy`. Keep the coordinator folder private. Use the P9.2 guide for the revised inputs, even though the blank scoring template still says P9.1. See the [Priority 9.1 retest](../reports/PRIORITY_9_1_RETEST.md).

The interactive grading worker loads its code when it starts. An existing session keeps the old grading rules. Save any practice records you need before stopping it and starting a new demo.

The [Priority 3 baseline](../reports/PRIORITY_3_GRADING.md) explains the original key. The [Priority 3.1 retest](../reports/PRIORITY_3_1_RETEST.md) covers the grading changes and the updated programming case.

## Stop or start over

In a second terminal at the repository root, run the following command. You can also press Ctrl+C in the launcher terminal.

```powershell
npm run demo:stop
```

Stopping discards the temporary databases, credentials, stored submissions and built client. The sample file copies and service log remain in `.tmp_verify/demo/`. Starting again creates new accounts, databases, passwords and exams. Use a new private window if your browser still has an expired session.

## Local requirements and isolation

- Use Node.js 22.12+ with the installed frontend dependencies, PHP 8.4 with Composer dependencies, PDO MySQL and ZIP, and Python with `python-docx`. Run from a checkout with the assessment fixtures in `server-backend/tests/Fixtures/Evaluation`.
- Docker needs the local `mysql:8.4` and `saras-runner:latest` images. Use a local Docker context with `DOCKER_HOST` unset. Ollama needs the pinned `qwen3:8b` model with Q4_K_M quantization. The launcher checks the full digest in [environment.mjs](../../tests/demo/environment.mjs). It does not pull images or models.
- The app listens only on `127.0.0.1:43100`. PHP, Ollama and both databases use separate loopback ports. The launcher generates new keys, bypasses the project's environment files and caches, and keeps Laravel uploads and logs in a new `server-backend/storage/framework/testing/demo-*` directory.
- The application and database queue share a temporary MySQL server. Submitted SQL runs on a second server with a disposable schema and restricted user. The launcher checks both server hostnames before migrating the empty application database. It uses no existing database volumes.
- The SARAS programming runner executes Python, Java or C in network-disabled containers. The demo uses a local queue worker and a dedicated Ollama process with cloud access disabled. It leaves the normal SARAS feature flags and configuration unchanged.
- If startup fails, check the terminal, `.tmp_verify/demo/services.log` and the demo-specific Laravel log path printed by the launcher. If the port is occupied, check whether a demo is already running before starting another. Use the stop command for the current demo. Avoid stopping unrelated Docker services.
