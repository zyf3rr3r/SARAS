# Figure 4 — Use Case Diagram
## Skill-Based Automated Revalida Assessment System (SARAS)
**Saint Michael College of Caraga (SMCC) — College of Computing and Information Sciences (CCIS)**

> **Provisional Manuscript Reference:** November 23, 2026 PDF (`Figure 4. Use Case Diagram`).  
> **Generated Figure Artifacts:** [`saras-use-case-diagram.png`](./saras-use-case-diagram.png) | [`saras-use-case-diagram.svg`](./saras-use-case-diagram.svg)  
> **Obsolete Artifacts Notice:** Legacy six-actor figures (`saras-use-case-diagram-literal.png`, `saras-use-case-diagram-literal.svg`) referencing Finance/HRDO clearance, G Suite/LMS password reset, attendance tracking, and 50 MB uploads are **obsolete** and superseded by this four-actor model.

---

## Figure 4 — SARAS Use Case Diagram (Four Canonical Actors)

![Figure 4: SARAS Use Case Diagram](./saras-use-case-diagram.png)

### Four Canonical Account Categories & Authorization Boundaries

| Canonical Actor | Preserved Internal DB Role(s) | Authorized Use Cases | Explicit Restrictions |
|---|---|---|---|
| **Student Examinee** | `student` | Authenticate (Student ID + JWT single session), View Assigned Revalida & Starter Files, Upload Practical Deliverables (4 official competencies, `≤ 20 MiB`, pre-deadline), Track Grading Pipeline Status, View Officially Released Results & Export Individual PDF | Cannot invoke privileged grading endpoints (`403`); cannot view unreleased scores or other students' records. |
| **Proctor Evaluator** | `proctor`, `faculty` | Authenticate (Email + JWT), Author & Approve Draft Academic Rubrics for Assigned Exams *(provisional default)*, View Assigned Exam Roster (Room/Seat), Inspect Evidence & Deterministic/AI Checks, Confirm or Override Scores (with mandatory remarks), Explicitly Release Official Results & Export PDF | Roomless pre-assignments apply **only** to `draft` exam rubrics; active exam/submission access strictly requires `room_id IS NOT NULL`. Attendance check-in disabled by default (`SARAS_ENABLE_ATTENDANCE=false`). |
| **EDP System Administrator** | `edp`, `admin` | Authenticate (Email + JWT), Manage Academic Hierarchy (Departments/Programs/Courses) & Revalida Cycles, Provision & Activate Examinations (blocked until rubric approved), Manage Rooms & Proctor Rosters (CSV/XLSX import, Door Signage PDF), Manage User Accounts & Access Scopes, View System-Wide Audit Logs & Health | **Excluded** from independently creating/approving academic rubrics (`403`), awarding/overriding academic scores (`403`), and releasing official results (`403`). |
| **Dean / Program Chair** | `dean`, `program_chair` | Authenticate (Email + JWT), View Department/Program-Scoped Oversight Dashboard & Analytics, View Scoped Read-Only Rubrics & Review Records, View Department/Program-Scoped Read-Only Audit Logs (no cross-department leakage) | **Read-only by default.** Conditional academic write permissions (`can_edit_rubrics`, `can_approve_rubrics`, `can_modify_scores`, `can_validate_scores`, `can_release_results`) remain **disabled (`false`) by default** until explicitly authorized by SMCC within conjunctive department/program scope. |

```mermaid
flowchart LR
    ST(["Student Examinee"])
    PR(["Proctor Evaluator"])
    EDP(["EDP System Administrator"])
    OV(["Dean / Program Chair"])

    subgraph SARAS["SARAS System Boundary"]
        UC_AUTH(("Authenticate & Single-Session JWT"))
        UC_SUB(("Upload Practical Deliverables\n4 Official Competencies, <= 20 MiB"))
        UC_TRACK(("Track Pipeline Status &\nView Released Results / PDF"))
        UC_RUB(("Author & Approve Draft Rubrics\nAssigned Exams"))
        UC_REV(("Review Evidence, Validate / Override\nScores & Release Official Results"))
        UC_EXAM(("Provision Cycles, Exams,\nRooms & Proctor Rosters"))
        UC_USER(("Manage Users & Access Scopes"))
        UC_ANA(("View Scoped Analytics &\nRead-Only Audit Logs"))
        UC_COND(("Conditional Scoped Academic Approval\n[Disabled by Default; Explicit Grant Only]"))
    end

    ST --- UC_AUTH
    PR --- UC_AUTH
    EDP --- UC_AUTH
    OV --- UC_AUTH

    ST --- UC_SUB
    ST --- UC_TRACK

    PR --- UC_RUB
    PR --- UC_REV
    PR --- UC_ANA

    EDP --- UC_EXAM
    EDP --- UC_USER
    EDP --- UC_ANA

    OV --- UC_ANA
    OV -.->|"if explicitly granted in scope"| UC_COND
```
