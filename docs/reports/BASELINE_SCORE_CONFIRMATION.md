# Baseline score confirmation

On December 23, 2026, the Proctor and Faculty test accounts confirmed eight sample submissions through the SARAS review page. All 36 criterion marks matched their original values after a full page reload and a fresh read from the review API. Each review had a new revision, a confirmation timestamp and a status of **Graded**. The student saw the same totals after release.

The browser tests used [isolated practice environments](../guides/ISOLATED_DEMO.md) with temporary application and SQL grading databases. The Proctor reviewed complete answers in Exam A. Faculty reviewed partially correct answers in Exam B. These checks verify that SARAS saves grades. Independent faculty evaluation of the grading rules is a separate task.

## Saved scores

The marks below follow the rubric order. Each competency is worth 20 points.

| Competency | Proctor marks | Total | Faculty marks | Total |
| --- | --- | ---: | --- | ---: |
| Word Processing | 4, 4, 4, 4, 4 | 20 | 4, 0, 0, 4, 4 | 12 |
| Spreadsheet | 4, 4, 4, 4, 4 | 20 | 4, 4, 4, 2.4, 0 | 14.4 |
| Database | 4, 4, 4, 4, 4 | 20 | 4, 0, 4, 4, 0 | 12 |
| Programming and Logic | 4, 4, 12 | 20 | 4, 4, 8 | 16 |

## What changed

The baseline button omitted the marks from the request. The server rejected it, but the page showed **Score Confirmed** whenever a provisional score record existed.

**Confirm Baseline Criterion Scores** now sends the original marks, criterion identifiers, review revision and feedback. A reviewer who changes points must provide a justification and use **Save Adjusted Criterion Scores**. A simulated rejection left the marks provisional and the confirmation panel hidden. The Proctor's remarks persisted after a successful save.

Confirmation and release remain separate. The student could download the four individual reports and the combined PDF only after release. The workflow also rejected attempts to save an outdated review or overwrite released marks.

## Repeat the checks

- Run `npm run check` and `npm test` for type checking and client tests. The score tests cover zeros, fractions, missing marks and adjustments that leave the total unchanged.
- With the isolated practice model running, run `npm run demo:journey`. It creates temporary databases and separate student and proctor browser profiles. It confirms all four full-credit submissions through the review button, reloads the marks and checks student access before and after release.
- To repeat the partial-credit check in a fresh practice session, use the Exam B samples listed in [workflow-api.mjs](../../tests/demo/workflow-api.mjs) with `sample(skill, false)`. Sign in as the assigned Faculty reviewer and compare the reopened marks with the Faculty columns above.

The **Save the review** chapter of the updated Proctor & Faculty tutorial starts at 1:40. The baseline button appears at 1:52, followed by the saved status and total.
