# Priority 9.1 grading retest

On December 23, 2026, SARAS matched the applicable reference on **80 of 80 synthetic submissions and 360 of 360 criterion marks**. The test used the original file bytes from two sets. Three spreadsheet grades rose after a recognition fix. One programming grade fell after two scored inputs changed. Independent faculty scoring remains pending.

| Competency | Priority 3.1 files | Faculty packet files | Combined criterion marks |
| --- | ---: | ---: | ---: |
| Word Processing | 10/10 | 10/10 | 100/100 |
| Spreadsheet | 10/10 | 10/10 | 100/100 |
| Database | 10/10 | 10/10 | 100/100 |
| Programming | 10/10 | 10/10 | 60/60 |
| Total | 40/40 | 40/40 | 360/360 |

## What the scores mean

The [first set](PRIORITY_3_1_RETEST.md) retained all 180 original reference marks. On the second set, the three valid formulas previously lost four points each. The matcher now checks individual cell references in grouped additions, scalar `SUMPRODUCT` expressions and products with a factor of one. It still rejects incorrect references, extra factors, repeated or missing lines, and typed amounts in place of formulas. It supports these specific forms without executing workbook expressions.

The default programming rubric still assigns four points each to syntax and signature, plus two points for each of six functional tests. Two longer inputs now catch programs that process only a fixed prefix of the input. Instructor-supplied cases retain precedence.

The P9.2 reference was frozen before grading. Only one functional mark changed from the previous reference. Compared with the original P9.1 key, the second set matches **39/40 totals and 179/180 marks**. All 60 predicted programming returns or call failures matched the revised reference.

## Evidence and isolation

The runs used the local changes on top of `34fad1d`, recorded as `saras-orchestrator-1.2`. Each replay used fresh synthetic accounts, temporary MySQL application and grading databases, a loopback upload API and sandboxed program execution. The scorer checked stored file hashes against the original submissions. Additional SQL checks and five extra programming inputs per file carried no points. The runs did not request AI feedback, confirm grades or release results.

The private run records contain the identifiers, key fingerprints and individual scoring evidence. The original archives and keys remain unchanged.

## Regression checks

- The repeat run reproduced the first set's 40 file hashes, 180 marks, statuses and supplemental probe outcomes. The temporary containers, networks and application storage for all runs were removed. The existing interactive practice session was left running with its original worker.
- TypeScript passed and Vitest passed 57 client tests.
- The full isolated PHPUnit suite passed 261 tests and 1,678 assertions. The disposable MySQL instance had zero extra schemas and zero grading users before and after the suite.
- All three Python spreadsheet parser tests passed.
- The offline comparison tool handled invalid, missing and duplicate marks, reviewer disagreements, a single competency and export using disposable returns.

## Repeat and hand off

Follow the [isolated replay guide](../guides/ISOLATED_DEMO.md#check-grading-accuracy). Use `--replay` with a completed standard run for the first set and `--packet` with the matching private archives for the second.

Share only the faculty ZIP with independent reviewers. Use the new **P9.2 guide** with its enclosed blank P9.1 template. The worksheet fields and point weights are unchanged. Keep the coordinator archive private and verify which inputs each reviewer used before comparing scores. These results cover the two synthetic sets. They do not establish accuracy on unseen work, faculty agreement or readiness for official grading.
