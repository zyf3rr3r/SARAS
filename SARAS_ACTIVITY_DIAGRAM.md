# Figures 5–8 (Activity Diagrams) & Figures 9–12 (Sequence Diagrams)
## Skill-Based Automated Revalida Assessment System (SARAS)
**Saint Michael College of Caraga (SMCC) — College of Computing and Information Sciences (CCIS)**

> **Provisional Manuscript Reference:** November 23, 2026 PDF (`Figures 5–8: Activity Diagrams`, `Figures 9–12: Sequence Diagrams`).  
> **Obsolete Documentation Notice:** Prior versions of this file referencing `50 MB` uploads, `Redis / Laravel Horizon`, `Llama 3.1 / Qwen 2.5 Coder`, live attendance tracking, and the fabricated heuristic fallback formula `Score = 60 + (Ratio x 35)` are **obsolete** and removed. SARAS strictly enforces **fail-closed evaluation** with zero fabricated scores.

---

## Figures 5–8 — Role-Based Activity Diagrams

### Figure 5 — Student Examinee Activity Diagram
```mermaid
flowchart TD
    S0([Start]) --> S1["Authenticate via Student ID & Password\n(Single-Session JWT)"]
    S1 --> S2["View Active Assigned Examination\n& Official Competencies"]
    S2 --> S3["Download Starter File & Upload Deliverable\n(<= 20 MiB, Official Formats)"]
    S3 --> S4{"Server-Side Deadline,\nMIME, OOXML & Duplicate Check?"}
    S4 -- "Invalid / Expired / Locked" --> S5["Return HTTP 422 / 409\n(No Submission Created; Cleanup Temp Files)"]
    S5 --> S2
    S4 -- "Valid" --> S6["Store SHA-256 Artifact in Private Storage\n& Auto-Dispatch ProcessGradingJob (afterCommit)"]
    S6 --> S7["Poll /api/submissions/{id}/grading-status\n(queued -> checking -> ai_grading -> provisional)"]
    S7 --> S8{"Official Results Explicitly\nReleased by Proctor?"}
    S8 -- "No" --> S9["Display Pending / Provisional Status\n(Official PDF Blocked)"]
    S8 -- "Yes" --> S10["View Criterion Breakdown, Feedback &\nDownload Official Individual PDF"]
    S10 --> S11([End])
```

### Figure 6 — Proctor Evaluator Activity Diagram
```mermaid
flowchart TD
    P0([Start]) --> P1["Authenticate via Institutional Email\n(Single-Session JWT)"]
    P1 --> P2["Review Draft Exam Rubric\n(Draft Pre-Assignment Allowed Before Seating)"]
    P2 --> P3{"Weights = 100% &\nCriteria Complete?"}
    P3 -- "No" --> P4["Edit Criteria / Bulk Update\n(Version-Forked if Submission-Linked)"]
    P4 --> P2
    P3 -- "Yes" --> P5["Approve Academic Rubric\n(Unlocks Exam Activation; Audit Logged)"]
    P5 --> P6["Monitor Assigned Room Roster & Review Queue\n(Requires room_id IS NOT NULL on Active Exams)"]
    P6 --> P7["Inspect Student Artifact, Deterministic Checks,\nSandbox Results & Fail-Closed AI Remarks"]
    P7 --> P8{"Confirm Provisional Score\nor Override Criteria?"}
    P8 -- "Confirm" --> P9["Record Confirmation in FinalScore"]
    P8 -- "Override" --> P10["Enter Mandatory Internal Remark &\nAppend to ScoreAdjustmentHistory"]
    P9 & P10 --> P11{"All Required Competencies\nConfirmed & Unresolved = 0?"}
    P11 -- "No" --> P6
    P11 -- "Yes" --> P12["Explicitly Release Official Results\n& Enable Student PDF Export"]
    P12 --> P13([End])
```

### Figure 7 — EDP System Administrator Activity Diagram
```mermaid
flowchart TD
    E0([Start]) --> E1["Authenticate via Institutional Email\n(Single-Session JWT)"]
    E1 --> E2["Configure Academic Hierarchy\n(Departments, Programs, Courses, Cycles)"]
    E2 --> E3["Provision Examination\n(Explicit Official Competencies Required)"]
    E3 --> E4["Manage Rooms, Seats & Proctor Rosters\n(Attendance Check-In Disabled by Default)"]
    E4 --> E5{"Approved Academic Rubric\nPresent for Enabled Skills?"}
    E5 -- "No" --> E6["Activation Blocked (HTTP 422)\nAwait Authorized Proctor Approval"]
    E6 --> E5
    E5 -- "Yes" --> E7["Activate Examination\n(EDP Cannot Approve Rubrics or Scores)"]
    E7 --> E8["Manage User Accounts, Access Scopes,\nSystem Health & System-Wide Audit Logs"]
    E8 --> E9([End])
```

### Figure 8 — Dean / Program Chair Activity Diagram
```mermaid
flowchart TD
    D0([Start]) --> D1["Authenticate via Institutional Email\n(Single-Session JWT)"]
    D1 --> D2["Load Conjunctive Department / Program Scope\n(UserAccessScope AND Boundaries)"]
    D2 --> D3["View Scoped Analytics, Rankings & Trends\n(Zero Cross-Department / Sibling-Program Access)"]
    D3 --> D4["Inspect Scoped Read-Only Rubrics,\nSubmissions & Review Records"]
    D4 --> D5["Inspect Scoped Read-Only Audit Logs\n(Scoped Rows, Details & KPI Counters)"]
    D5 --> D6{"Explicit Granular Capability\nAuthorized by SMCC?"}
    D6 -- "No (Default)" --> D7["Remain Strictly Read-Only\n(Mutation Endpoints Return HTTP 403)"]
    D6 -- "Yes (Explicit Grant)" --> D8["Execute Only Explicitly Granted Action\nWithin Authorized Department / Program Scope"]
    D7 & D8 --> D9([End])
```

---

## Figures 9–12 — Role-Based Sequence Diagrams

### Figure 9 — Student Upload & Backend-Controlled Grading Dispatch Sequence
```mermaid
sequenceDiagram
    actor Student as Student Examinee
    participant SPA as React Frontend
    participant API as Laravel SubmissionController
    participant DB as MySQL 8.0 + Private Storage
    participant Queue as Database Queue Worker
    participant Eval as Deterministic / Sandbox / Ollama (Qwen3 8B)

    Student->>SPA: Select official competency & file (<= 20 MiB)
    SPA->>API: POST /api/submissions (multipart + JWT)
    API->>API: Verify active exam, deadline, enabled skill, MIME, OOXML safety
    alt Validation Failed / Deadline Passed / Duplicate In-Flight
        API-->>SPA: HTTP 422 or 409 (cleanup orphan files)
    else Valid Submission
        API->>DB: Transaction: lockForUpdate + persist Submission & SHA-256 file (status=queued)
        API->>Queue: ProcessGradingJob::dispatch()->afterCommit()
        alt Dispatch Exception
            API->>DB: Mark status=grading_failed (recoverable via saras:recover-stranded-submissions)
        end
        API-->>SPA: HTTP 201 Created (status=queued)
        Queue->>Eval: Extract evidence (Python) + Deterministic/Sandbox checks
        Queue->>Eval: Call OllamaService (Qwen3 8B, fail-closed JSON)
        alt Ollama Offline / Invalid JSON
            Eval-->>Queue: status=unavailable (0 fabricated scores; mark unresolved_points)
        else Valid AI Rationale
            Eval-->>Queue: Structured justification & feedback
        end
        Queue->>DB: Persist deterministic_checks, ai_assessments, provisional final_scores
    end
```

### Figure 10 — Proctor Rubric Approval, Review & Official Release Sequence
```mermaid
sequenceDiagram
    actor Proctor as Proctor Evaluator
    participant SPA as React Frontend
    participant API as Rubric / Proctor / ResultPdf Controllers
    participant Policy as ProctorAccess + OfficialResultService
    participant DB as MySQL 8.0

    Proctor->>SPA: Approve draft rubric
    SPA->>API: POST /api/rubrics/{id}/approve
    API->>Policy: canApproveRubrics(proctor, exam)
    Policy-->>API: Authorized (draft pre-assignment allowed)
    API->>DB: Set rubric status=approved + AuditLog
    API-->>SPA: HTTP 200 OK

    Proctor->>SPA: Inspect evidence & submit review
    SPA->>API: POST /api/proctor/submissions/{id}/review
    API->>Policy: canAwardGrades + room_id IS NOT NULL
    API->>DB: Update criterion scores, FinalScore, append ScoreAdjustmentHistory
    API-->>SPA: HTTP 200 OK

    Proctor->>SPA: Explicitly release student results
    SPA->>API: POST /api/proctor/students/{id}/release
    API->>Policy: OfficialResultService::evaluate(lockForUpdate=true)
    alt Blockers Present (missing competency / unresolved / unconfirmed)
        API-->>SPA: HTTP 422 with blocker list
    else Complete & Confirmed
        API->>DB: Set is_released=true, released_by, released_at + AuditLog
        API-->>SPA: HTTP 200 OK (Student PDF unlocked)
    end
```

### Figure 11 — EDP Examination Provisioning & Roster Administration Sequence
```mermaid
sequenceDiagram
    actor EDP as EDP System Administrator
    participant SPA as React Frontend
    participant API as Exam / RoomAssignment Controllers
    participant DB as MySQL 8.0

    EDP->>SPA: Create exam with explicit official competencies
    SPA->>API: POST /api/exams
    API->>API: Enforce SARAS_ENABLE_WEB_DEV=false (422 if web_development or unguessed year 3/4)
    API->>DB: Persist Exam (status=draft), ExamSkills, Draft Rubric + AuditLog
    API-->>SPA: HTTP 201 Created

    EDP->>SPA: Assign rooms, seats & Proctor rosters
    SPA->>API: POST /api/admin/proctor-rosters/bulk-assign
    API->>DB: Lock & update RoomAssignments + AuditLog
    API-->>SPA: HTTP 200 OK

    EDP->>SPA: Attempt exam activation
    SPA->>API: POST /api/exams/{id}/activate
    API->>DB: Verify approved rubric exists for all enabled skills
    alt Rubric Not Yet Approved by Proctor
        API-->>SPA: HTTP 422 Activation Blocked
    else Approved Rubric Exists
        API->>DB: Set exam status=active
        API-->>SPA: HTTP 200 OK
    end
```

### Figure 12 — Dean / Program Chair Scoped Oversight & Audit Inspection Sequence
```mermaid
sequenceDiagram
    actor Oversight as Dean / Program Chair
    participant SPA as React Frontend
    participant API as Analytics / Admin Controllers
    participant Policy as ProctorAccess (Conjunctive AND Scope)
    participant DB as MySQL 8.0

    Oversight->>SPA: Open Analytics & Audit Logs
    SPA->>API: GET /api/admin/audit-logs
    API->>Policy: auditLogsFor(user) -> examsFor(user)
    Policy->>DB: Query ONLY in-scope Exam/Rubric/Submission/Roster/FinalScore logs & KPIs
    DB-->>API: Scoped paginated rows + scoped KPI counts
    API-->>SPA: HTTP 200 OK (Zero cross-department leakage)

    Oversight->>SPA: Request out-of-scope audit record or academic write
    SPA->>API: GET /api/admin/audit-logs/{otherDeptId} or POST /api/rubrics/{id}/approve
    API->>Policy: Verify scope & granular boolean (default=false)
    Policy-->>API: Denied
    API-->>SPA: HTTP 403 Forbidden
```
