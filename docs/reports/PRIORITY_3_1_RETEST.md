# Priority 3.1 grading retest

On December 23, 2026, SARAS matched the answer key on all **40 submissions and 180 criterion marks** in the isolated accuracy test. The [Priority 3 baseline](PRIORITY_3_GRADING.md) used the same files. Their SHA-256 hashes matched before and after upload. All 12 earlier scoring differences were resolved, including the Word report that originally needed manual review.

| Competency | Files matched before | Files matched after | Criteria matched after |
| --- | ---: | ---: | ---: |
| Word processing | 7/10 | 10/10 | 50/50 |
| Spreadsheet | 7/10 | 10/10 | 50/50 |
| Database | 6/10 | 10/10 | 50/50 |
| Programming | 8/10 | 10/10 | 30/30 |
| Total | 28/40 | 40/40 | 180/180 |

## One change to the answer key

The programming rubric still awards four points for syntax, four for the signature and two per passing case. Two of the six default inputs now contain even numbers beyond position four. The solution in folder 10 only reads the first four elements. It now passes four cases and earns **16/20**, down from 20/20. The expected marks for the other 39 files stayed the same.

## What changed

| Area | Corrected behavior | Evidence from the replay |
| --- | --- | --- |
| Word | Recognize numbered section headings. Include Body Text paragraphs in both font parsers. | 03 and 04 earned 20. The mixed-font report in 10 earned 16. |
| Spreadsheet | Recognize grouped factors, reordered additions and sums of split ranges. Check that each required cell appears exactly once. | 04, 05 and 06 each rose from 16 to 20. The two partly correct workbooks retained 18.4 and 15.2. |
| Database | Inspect the result query's outer sort clause and replay qualifying queries with two additional year-two students and a nonmatching student. Check the original four rows before adding records. | 02, 03 and 04 each rose from 16 to 20. The query with `LIMIT 2` in 10 fell from 20 to 16. |
| Programming | Check the function's arguments in the sandbox. Accept both permitted spellings for the practice task. | Python 05 rose from 8 to 20. The function without an input parameter in 09 fell from 8 to 4. |

Each replay checked 60 scored programming cases and another 50 inputs outside the rubric. All five correct programs passed all eleven inputs each. The extra SQL test used a different pair of additional students from the grader's own test.

## Regression checks

- All 212 Laravel tests passed with 1,585 assertions. The in-memory group ran 191 tests with 1,480 assertions.
- The remaining 21 Docker integration and isolation tests passed with 105 assertions. The disposable SQL server had zero leftover grading schemas and evaluation users.
- All 23 frontend tests passed. The TypeScript check and syntax checks passed.

One earlier Docker regression run graded the flawed Java reference at 8/20 while the 40-file replay was also running. The original assertion recorded only the total, so the precise cause is unknown. The Java runner now compiles the solution and driver together and limits JVM startup work. A failed or incomplete sandbox run leaves the functional mark unresolved. The Java regression now checks syntax, signature and test points individually. The full Docker suite ran separately and verified 4 + 4 + 8 = **16/20**.

## Scope and repeatability

Use [the demo guide](../guides/ISOLATED_DEMO.md#check-grading-accuracy) to generate a fresh cohort or replay a completed run. The test writes each file and its expected marks before grading. A replay keeps the original file bytes, uses the updated key, verifies the stored uploads and saves the new results separately.

The test used the student upload API, the deterministic grading service, disposable MySQL application and evaluation servers, and network-disabled programming containers. It did not contact an AI model or confirm or release any marks. The standard practice tasks still use the original rubric weights. Manually configured programming cases retain their own inputs.

Both replays, including the one after the Java runner changes, produced identical scores and status labels on all 180 criteria. The two accuracy runs and both Docker regression runs left no test containers or networks. The original practice session remained active.

These results describe this set of related synthetic submissions. They cannot establish accuracy on other exams or real student work. A faculty reviewer should check representative original submissions and the scoring policy before relying on the grades.

A queue worker keeps the code loaded at startup. Save any practice results you need before starting a fresh demo with the updated worker. Stopping a demo discards its database.
