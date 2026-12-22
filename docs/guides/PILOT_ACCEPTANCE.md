# Faculty and student acceptance session

Use the [isolated practice environment](ISOLATED_DEMO.md) on one test computer. This exercise uses sample accounts, synthetic work and the approved practice rubric. Keep the practice site on loopback. Use separate browser profiles for the student and faculty roles. The password is in the local demo accounts file. Follow the [institutional decisions](../requirements/INSTITUTIONAL_DECISIONS.md) before recruiting participants or collecting research data.

## Before the session

- Wait for [all four startup checks](http://127.0.0.1:43100/__demo) to pass. Record the commit from `git rev-parse --short HEAD`, browser and screen width. Keep real names and passwords off the worksheet.
- Choose unused practice accounts. Pair `2026-00001` with `proctor@saras.example.test` for Exam A and `2026-00003` with `faculty@saras.example.test` for Exam B. The runs below use the five-student interactive roster.
- Use [complete files](../../.tmp_verify/demo/uploads/complete) for A and [practice files](../../.tmp_verify/demo/uploads/practice) for B. Choose Python for programming. Before opening a review, the faculty reviewer should score the four files independently using the rubric. Record expected points per criterion.
- If an account already has work, use another unused student in the same room or arrange a new practice session. Stopping the demo discards the practice records.

## Walkthrough

| Participant | Task | Expected result |
| --- | --- | --- |
| Student | Open the dashboard and select Word Processing. | All four rows start at Pending. The upload page opens the selected exam and competency. |
| Student | Upload a DOCX. Follow Track, then revisit the upload tab. | The file name and reference agree. The saved file has a tracking link. No replacement is offered. |
| Student | Submit the XLSX, SQL and Python files. Return to the dashboard. | Four distinct records appear. Progress reaches 100%. Waiting for grading or review does not reveal points. |
| Faculty | Open the assigned roster and review each file against the independent marks. | The correct student, exam, file, criterion evidence and rubric maximum appear. Record any scoring disagreement before confirming. |
| Faculty and student | Confirm two competencies. Check the student view. Confirm the other two, then pause before release. | Each confirmed row shows Awaiting Release. Official points, feedback and PDF remain hidden. |
| Faculty and student | Leave Track open in the student profile. Release results once in the reviewer profile. | The student sees Released and the official score without reloading. The dashboard and results agree. |
| Student | Download the overall report and four competency reports. Open each PDF. | Names, exam, competency, marks, maxima and approved feedback match the release. The seal and SARAS mark are legible. |
| Both | Repeat for Exam B. Review the less complete files. | Only the assigned room is visible. The reviewer can explain each deduction. The student can find the feedback. |

Repeat the dashboard and tracking steps at a narrow viewport. Ask the student to explain how they know a file was received and when their mark became official. Ask the reviewer which decisions required extra help. Record the first obstacle before offering guidance.

## Record the decision

Copy this table for each session. The automated rehearsal cannot fill in the participant decision.

| Field | Session record |
| --- | --- |
| Date, build, browser, width, exam | Pending |
| Tasks completed without assistance | Pending |
| Expected and observed points per competency | Pending |
| Differences by criterion and reviewer explanation | Pending |
| Report discrepancies or usability issues | Pending |
| Blocking issue, owner and retest result | Pending |
| Student decision and date | Pending |
| Faculty decision and date | Pending |

Pause the pilot for missing work, duplicate grades, incorrect marks, early disclosure, visibility outside an assigned roster, or conflicting reports. Keep only the synthetic reference, observed behavior and redacted screenshot needed to reproduce an issue. Retest after correction and ask both participants to record their decisions.
