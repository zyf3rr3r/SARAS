# SARAS roadmap

SARAS is preparing for institutional use at Saint Michael College of Caraga. The first release candidate is for evaluation with synthetic work. The milestones below describe the evidence needed to move forward. They carry no promised launch date.

## Verified in isolated testing

| Workflow | Evidence |
| --- | --- |
| Evaluate documents, spreadsheets, programs and SQL | [Two synthetic sets](docs/reports/PRIORITY_9_1_RETEST.md) matched 360 reference marks across 80 submissions. |
| Recover an upload and track a submission | [Student workflow tests](docs/reports/PRIORITY_4_TO_8.md) exercised lost receipts, retries and duplicate submissions. |
| Confirm a grade and release it separately | [Score confirmation tests](docs/reports/BASELINE_SCORE_CONFIRMATION.md) checked saved marks after a reload. |
| Recover an assessment environment | [Recovery rehearsal](docs/reports/PRIORITY_12_TO_16.md) compared restored records and uploaded files in temporary services. |

The test keys establish expected behavior on known cases. Independent faculty scoring is still pending.

## Next decisions and checks

### 1. Compare SARAS with faculty scoring

After the required approvals, give independent reviewers the same practice files and a blank rubric. Keep reference marks separate until reviewers finish. Compare each criterion, record disagreements and document how reviewers resolved them. Repeat the comparison on unseen synthetic examples.

**Evidence to publish** includes an aggregate comparison by competency, a description of the review method and regression cases for confirmed errors. Keep individual scores and reviewer packets private.

### 2. Confirm academic rules and access

The institution needs to approve enrollment verification, grading thresholds, weighting, late work, resubmissions and retakes. Record the decisions in the [institutional requirements](docs/requirements/INSTITUTIONAL_DECISIONS.md). Test the approved permissions for each role, including attempts to view work from a different room or exam.

**Completion requires** an approved policy record and passing tests for permitted and denied actions. Faculty retain responsibility for grade confirmation and result release.

### 3. Rehearse on the intended infrastructure

Repeat the [operations checks](docs/guides/ISOLATED_OPERATIONS.md) in an authorized staging environment. Measure queue delays and upload failures under the expected class load. Verify isolated program and SQL execution, local feedback behavior during outages, access to backups and restoration to fresh storage. Review the [remaining security findings](docs/security/SECURITY_FINDINGS.md).

**Completion requires** recorded results against agreed capacity and recovery targets, plus a decision on each remaining deployment risk.

### 4. Run an authorized pilot

Once the institution authorizes a pilot, follow the [faculty and student walkthrough](docs/guides/PILOT_ACCEPTANCE.md). Record unresolved issues, repeat affected checks after fixes and obtain a separate decision before official use.

## Where contributors can help now

Add synthetic test cases for equivalent spreadsheet formulas, incomplete programs or interrupted submissions. Improve setup instructions on a fresh checkout. See [Contributing](CONTRIBUTING.md) for the test commands and [open issues](https://github.com/zyf3rr3r/SARAS/issues) for current discussions.
