# Priority 2 workflow verification

SARAS passed the two synthetic exam journeys on December 22–23, 2026. Testing uncovered three database lock problems, an early disclosure of grading evidence and incorrect reviewer labels. The [practice environment](../guides/ISOLATED_DEMO.md) used separate MySQL application and SQL grading containers, local Qwen3 8B and the network-disabled programming runner.

## Grading results

The test uploaded eight sample files through the student API. The stored files matched the original samples by SHA-256. SARAS read the DOCX styles and fields, inspected the XLSX cells and formulas, ran the SQL in a separate MySQL database and executed the Python functions against six test cases. The SQL exercise used the grader's default students table and query expectations. The Python exercise used its default even-number cases.

The test compared all 36 criterion scores with an answer key before sending any confirmations. The rubric rules awarded the points. Qwen completed a feedback response for each submission. The test used the assigned reviewer accounts to confirm the scores without overrides and release the results. These were automated role checks, with no independent faculty review of the grades.

| Competency | Exam A, complete | Exam B, flawed | Evidence from the flawed submission |
| --- | ---: | ---: | --- |
| Word processing | 20/20 | 12/20 | Missing Objectives heading and inconsistent body fonts |
| Spreadsheet | 20/20 | 14.4/20 | Three of five line totals correct, errors in D4 and D6, incorrect sum in D7 |
| Database | 20/20 | 12/20 | Incorrect length for full_name and incorrect filtering and ordering |
| Programming | 20/20 | 16/20 | Four of six Python cases passed. The function ignored zero and negative even numbers. |
| Sum of rubric points | **80/80** | **54.4/80** | |

The sums are a check on the four competencies. The demo has no institutional passing threshold or academic classification configured. These examples establish the behavior of the supplied fixtures only.

## Role and release checks

| Account | Verified behavior |
| --- | --- |
| Student | Students 2026-00002 and 2026-00004 saw only their assigned exams, submitted four files each and completed their sessions. Duplicate uploads, internal evidence access, premature PDF access and another student's results were denied. |
| Proctor | The Exam A reviewer recovered an interrupted session, reviewed the correct submissions, confirmed four scores and released the result for 2026-00002. |
| Faculty | The Exam B reviewer confirmed partial and zero criterion scores and released the result for 2026-00004. Both evaluators were restricted to their assigned rosters. |
| Admin | Viewed users, room assignments, engine health and audit records. Created a test evaluator and a four-competency exam with a draft rubric in a disposable copy. |
| EDP | Updated the draft exam, created a room and assigned a proctor in that copy. An administrator could not be assigned as proctor. Admin and EDP could export room signs. |
| Program chair | Viewed scoped exam analytics, audit records and the Exam A grade roster. User management was denied. |
| Dean | Viewed department analytics, audit records and the Exam B grade roster. User management was denied. |

Admin, EDP, chair and dean could neither confirm scores nor release results. The test rejected a stale review revision and an attempted release after just three confirmations. After all four confirmations, student scores and PDF access stayed hidden until explicit release. A repeat release changed zero records. A subsequent edit was rejected, and each release had exactly one audit event.

Both student dashboards and pending result screens were checked in Edge. After release, both students downloaded their full reports through the dashboard. API tests checked two individual reports, eight competency sheets, two room signs and two grade rosters. The PDF checks matched student identities, scores, percentages and reviewer names. The text in both Edge reports matched the final API downloads apart from generation timestamps. The grade roster kept the unreleased startup student's marks hidden. Staff actions were exercised through the authenticated API.

## Failures found and retested

- A second upload deadlocked with grading of the first file. Uploads now share the student lock, retain the exam lock that serializes first submissions and avoid a locking scan of other submissions. The proctor recovered the interrupted session without losing its first file.
- An early release request waited on the grader and timed out. The controller now rejects incomplete results before taking release locks and checks eligibility again inside the transaction.
- A student signing back in during inference timed out on the audit record's foreign key lock. The worker now saves the checks audit after inference, inside the same transaction. A fresh worker accepted sign-in and another upload while the first submission was still locked. It rejected a duplicate and an early release, then recorded the checks, AI assessment and completion exactly once.
- Before release, the student summary API hid numeric marks but returned criterion descriptions containing test outcomes. The unreleased sample exposed all 18 rows, including the programming test count. The API now returns zero criterion rows until release. The released student response still includes the itemized breakdown.
- Confirming a criterion set its evaluator label to MET even for zero or partial credit. The marks were correct. Unchanged criteria now retain their evidence and adjusted marks get the appropriate status. Older inconsistent labels are corrected when displayed. No released records were rewritten. A second read of both released reviews matched all 36 expected marks and labels.

## Regression evidence and repeatability

- 163 in-memory Laravel tests passed with 1,434 assertions. The temporary test storage needed a compiled-view directory for PDF rendering.
- 18 Docker tests passed with 70 assertions. SQL, Python, Java and C passed their correct and flawed fixture checks. The Docker suite reported zero leftover grading schemas or evaluation users.
- The eight-submission workflow used Python. Java and C were tested by the separate sandbox suite.
- The repeatable commands and local PDF paths are in the [demo guide](../guides/ISOLATED_DEMO.md#repeat-the-priority-2-workflow). Browser spot checks were run separately. Generated credentials, files and PDFs remain outside version control.

A running queue worker keeps the PHP source it loaded at startup. Start a fresh demo to load the updated worker after saving any results you want to keep. Stopping the demo discards its database.
