# Grading and release checks

This development branch uses synthetic submissions. The results below describe a local run and do not establish capacity for a live exam. The independent evaluation baseline remains v1.0.0-rc.1.

## Before opening a review

Open the grading status menu in the staff header. It refreshes every 30 seconds while the tab is visible. The Word and spreadsheet checks load the installed parser scripts with the configured Python interpreter. The Word check also imports python-docx. A missing parser, unreachable database or queue, failed submission, missing worker signal or failed check for an enabled service triggers a warning.

The menu shows the number of pending and failed submissions across the system. A worker reports each time it checks its configured queue. A signal older than 45 seconds is delayed. A busy job can take 300 seconds. A signal expires at 330 seconds. A synchronous queue runs inline. Workers and the server must share a cache. Restart long-running workers after updating the code so they begin reporting.

The programming check inspects the local runner image, the SQL check queries the evaluation database, and the Ollama check verifies the selected model. Disabled services stay disabled. These checks do not execute a student's files or prove that an entire grading job will succeed.

## Review and release

- Unsaved marks, feedback, justification and evidence stay in the open tab during a failed save. A warning appears before leaving with edits. Closing the tab discards them. No draft goes into persistent browser storage.
- If another evaluator saves first, compare the latest marks and feedback with your draft. Load the latest record or keep your own edits for another review. Unedited fields retain the other evaluator's values. A changed rubric or released result prevents reapplying a draft.
- Check any warning beside AI feedback. Pattern checks flag some unsupported criterion references, claims of misconduct and contradictions between comments and marks. They can miss errors or flag valid wording. Flagged text stays out of the default feedback field. The checks never award or deduct points.
- Use **Preview and release** in the review or **Release** in the roster. Check the student, exam, cycle, each score and feedback. **Cancel** leaves the results private. **Confirm release** makes the complete result and PDF available to that student.

Clients releasing a result must first request `GET /api/results/student/{id}/summary` with `cycle_id` and `exam_id` under the authorized reviewer's session. Send the corresponding `release_revision`, `confirm_release: true` and both IDs to `POST /api/proctor/students/{id}/release` after confirmation. A changed record returns HTTP 409. Load a fresh preview before trying again. An incomplete result or missing confirmation returns HTTP 422. A repeat release of an already released result changes no records.

## Reproduce the classroom run

Use the [isolated environment prerequisites](ISOLATED_DEMO.md). The classroom command starts its own local services. Do not start the interactive demo first.

```sh
npm run demo:classroom -- 10
npm run demo:classroom -- --ramp
```

The ramp runs 10, 25, 40, 50 and 100 synthetic students in sequence. Each stage uses two disposable MySQL instances, four PHP servers and four queue workers. Sign-ins share a loopback address and run in groups of at most 20 per minute. Up to 12 requests can be in flight. Each student submits four known correct files, retries a duplicate, completes the session and checks that unpublished scores are hidden.

The worker runs the document parsers and isolated programming and SQL checks. Model inference is off for this measurement. Each submission must have one completion and a provisional score of 20/20, with no confirmation, release, failed job or outstanding job. The reported memory figure is the highest PHP allocation for one worker. It excludes Docker, MySQL, the HTTP servers and model memory.

### Local measurements

These runs overlapped other development checks. The timings cannot predict exam-room response times. The elapsed time starts with the first upload and ends when grading finishes. Each 95th percentile covers all files in that stage.

| Students | Files | Upload p95 | Queue wait p95 | Grading p95 | Elapsed | Retries | Peak PHP memory per worker |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 40 | 3.62 s | 5.93 s | 5.17 s | 26.07 s | 7 | 44 MiB |
| 25 | 100 | 5.87 s | 34.01 s | 6.33 s | 84.45 s | 19 | 44 MiB |
| 40 | 160 | 4.53 s | 40.68 s | 6.50 s | 105.64 s | 0 | 44 MiB |
| 50 | 200 | 6.34 s | 70.95 s | 7.72 s | 175.18 s | 0 | 44 MiB |

The first 10-student attempt stalled at 37 completions. MySQL reported deadlocks during insertion of grading checks. The first fix deletes prior checks by their existing IDs. With that change all 40 and 100 files in the two smaller cohorts completed, but workers still retried writes to the attempt history. The second fix locks the parent submission before assigning attempt numbers. The 40- and 50-student stages completed with both fixes and no retries. The local 100-student attempt encountered an HTTP 500 during sign-in. Its retry was stopped to limit host load. The development branch runs the 100-student check on a hosted runner. Consult the CI result for the commit under review.

Run the large stages on a dedicated runner with Docker. Do not run several stages or inference jobs concurrently on a workstation. The PHP suite tests failed-worker recovery separately by simulating an interruption, checking file integrity and running recovery twice to verify that only one job is requeued.

A separate replay of 40 synthetic development files matched the expected scores for all 180 criteria across the four competencies. This check uses known answers. Independent graders have yet to establish agreement.
