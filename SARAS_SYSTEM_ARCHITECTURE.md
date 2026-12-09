# Figure 2 (System Architecture) & Figure 3 (Input-Process-Output)
## Skill-Based Automated Revalida Assessment System (SARAS)
**Saint Michael College of Caraga (SMCC) — College of Computing and Information Sciences (CCIS)**

> **Provisional Manuscript Reference:** November 23, 2026 PDF (`frenzel-rg-t-ferrer-manuscript-college-of-computing-and-information-sciences-1.pdf`, pending final institutional confirmation of `SARAS_Route2_Manuscript_v4_Corrected.docx`).  
> **Generated Figure Artifacts:**
> - **Figure 2 (System Architecture):** [`saras-system-architecture.png`](./saras-system-architecture.png) | [`saras-system-architecture.svg`](./saras-system-architecture.svg)
> - **Figure 3 (Input-Process-Output):** [`saras-ipo-diagram.png`](./saras-ipo-diagram.png) | [`saras-ipo-diagram.svg`](./saras-ipo-diagram.svg)

---

## Figure 2 — SARAS System Architecture

![Figure 2: SARAS System Architecture](./saras-system-architecture.png)

### Architectural Overview
SARAS is a multi-tier, deterministic-first practical competency evaluation platform supporting **four canonical institutional account categories** (preserving seven internal database role strings for backward compatibility):
1. **Student Examinee** (`student`)
2. **Proctor Evaluator** (`proctor`, `faculty`)
3. **EDP System Administrator** (`edp`, `admin`)
4. **Dean / Program Chair** (`dean`, `program_chair`)

```mermaid
flowchart TB
    subgraph Users["Four Canonical Account Categories"]
        ST["Student Examinee\n(student)"]
        PR["Proctor Evaluator\n(proctor / faculty)"]
        EDP["EDP System Administrator\n(edp / admin)"]
        OV["Dean / Program Chair\n(dean / program_chair)\nDefault Read-Only; Scoped"]
    end

    subgraph Frontend["Presentation Tier (React 19 + TypeScript + Vite)"]
        UI["Role-Scoped SPA\nJWT Single-Session Auth\nSubmission, Review, Rubric & Oversight Views"]
    end

    subgraph Backend["Application & Security Tier (Laravel 11 / PHP)"]
        API["REST API + RBAC + Scope Policies\nServer-Side Deadline & 20 MiB Upload Validation\nOOXML Zip-Bomb / XXE / Macro Security"]
        DISP["Transaction-Safe Queue Dispatch\nProcessGradingJob::dispatch()->afterCommit()\nRecoverStrandedSubmissionsCommand"]
        REL["OfficialResultService & ResultPdfController\nExplicit Proctor Release Gate + DomPDF"]
        AUD["Append-Only AuditLog &\nScoreAdjustmentHistory"]
    end

    subgraph Storage["Data & Private Artifact Tier"]
        DB[("MySQL 8.0 Database\nAcademic Hierarchy, Exams, Rubrics,\nSubmissions, Scores, Audits")]
        FS[("Private Submission Storage\nSHA-256 Hashed Artifacts\n.docx, .xlsx, .sql, .py/.java/.c")]
    end

    subgraph Eval["Assessment & Evaluation Tier"]
        PY["Python Evidence Extraction\npython-docx, openpyxl, sqlparse"]
        DET["Deterministic Rule Engine\nObjective Criterion Scoring"]
        SBX["Isolated Execution Sandboxes\nImplemented: ProgrammingSandboxService (saras-runner)\n& DatabaseSandboxService (eval_mariadb)\nManuscript Planned: Judge0 & MySQL Connector"]
        AI["Ollama Local AI Service (Fail-Closed)\nConfigured: Qwen3 8B (Q4_K_M), num_ctx=8192\nProvisional Advisory Feedback Only\n(Live Inference Unverified on Dev Host)"]
    end

    ST & PR & EDP & OV --> UI
    UI --> API
    API --> DB
    API --> FS
    API --> DISP
    API --> AUD
    DISP --> PY
    DISP --> DET
    DET --> SBX
    DET --> AI
    DET & AI --> DB
    PR --> REL
    REL --> DB
```

### Explicit Implementation vs. Manuscript Distinction
- **Sandbox Execution Services:** The current codebase implements isolated Docker sandboxes via `ProgrammingSandboxService` (`saras-runner:latest`) and `DatabaseSandboxService` (`eval_mariadb`), with `Judge0Service` available as a configurable/local-syntax fallback. The November 23 manuscript describes `Judge0` and `MySQL Connector` as the planned evaluation architecture. Both are documented transparently without disguising the difference. *Note: Docker-dependent sandbox integration tests (18 tests) remain unverified while Docker Desktop is offline.*
- **Local AI Service (`OllamaService`):** Configured for `qwen3:8b` (`Q4_K_M`, `num_ctx=8192`, `temperature=0`, `top_p=0.90`, `top_k=20`, `seed=42`, `num_predict=2048`) with environment overrides for low-VRAM development hardware. Evaluation is strictly **fail-closed**: if Ollama is offline or returns invalid JSON, no scores are fabricated and unresolved criteria require Proctor adjudication. *Note: Live Qwen3 8B inference and hardware latency remain unverified on the development host.*
- **Official Competency Scope:** New official examinations default to the four manuscript competencies (**Word Processing**, **Spreadsheet**, **Database**, **Programming**) with `SARAS_ENABLE_WEB_DEV=false` and `SARAS_ENABLE_ATTENDANCE=false`. Historical Web Development and attendance records are preserved intact.

---

## Figure 3 — Input-Process-Output (IPO) Model

![Figure 3: SARAS Input-Process-Output Diagram](./saras-ipo-diagram.png)

```mermaid
flowchart LR
    subgraph Input["INPUT"]
        I1["Approved Exam & Rubric Criteria\n(4 Official Competencies)"]
        I2["Student Deliverable Uploads\n(.docx, .xlsx, .sql, .py/.java/.c)\nProvisional Limit: 20 MiB"]
        I3["Department/Program Scopes,\nRoom & Proctor Rosters"]
    end

    subgraph Process["PROCESS"]
        P1["1. Server-Side Policy & File Validation\n(Deadline, MIME, SHA-256, OOXML Safety)"]
        P2["2. Transaction-Safe Queue Dispatch\n(ProcessGradingJob afterCommit)"]
        P3["3. Python Evidence Extraction &\nDeterministic Rule / Sandbox Checks"]
        P4["4. Provisional Fail-Closed AI Evaluation\n(Ollama Qwen3 8B Advisory Rationale)"]
        P5["5. Human Academic Review & Validation\n(Proctor Confirmation / Audited Override)"]
    end

    subgraph Output["OUTPUT"]
        O1["Explicitly Released Official Results\n& Criterion-Level Breakdown"]
        O2["Diagnostic Feedback &\nDownloadable Individual PDF Rating Sheet"]
        O3["Department-Scoped Analytics,\nAppend-Only Score History & Audit Logs"]
    end

    I1 & I2 & I3 --> P1 --> P2 --> P3 --> P4 --> P5 --> O1 & O2 & O3
```
