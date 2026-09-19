# 3.2 System Operational Flow & Assessment Activity Diagram
## Skill-Based Automated Revalida Assessment System (SARAS)

**Document Reference:** Chapter 3: Methodology & System Design — Section 3.2 Operational Flow  
**System:** Skill-Based Automated Revalida Assessment System (SARAS)  
**Target Output Artifacts:**
- **High-Resolution Graphic (PNG):** [`saras-activity-diagram.png`](./saras-activity-diagram.png) (3560 × 2660 px rendered, 300 DPI equivalent, publication-ready)
- **Scalable Vector Graphic (SVG):** [`saras-activity-diagram.svg`](./saras-activity-diagram.svg) (Lossless vector asset)
- **Interactive Visualizer (HTML):** [`saras-activity-viewer.html`](./saras-activity-viewer.html) (Browser-based Pan & Zoom viewer)

---

## 🖼️ Research Paper Figure

![Figure 3.2: SARAS Assessment Workflow Activity Diagram](./saras-activity-diagram.png)

### Academic Figure Caption
> **Figure 3.2. UML 2.5 Activity Diagram of the SARAS End-to-End Assessment Pipeline.**  
> The diagram illustrates the asynchronous, multi-stage assessment lifecycle structured across six operational swimlanes: *Student (Examinee)*, *Web Client & API Gateway*, *Queue & Orchestrator*, *Deterministic Evaluator*, *AI / LLM Advisory Service*, and *Faculty Evaluator (Human-in-the-Loop)*. The workflow traces the progression from institutional examination setup and client-side pre-validation, through Redis queue dispatch, multi-domain deterministic parsing (`.docx`, `.xlsx`, `.sql`, and sandboxed code execution via Judge0), fault-tolerant local LLM advisory evaluation (with automatic deterministic heuristic fallback), to human-in-the-loop faculty score confirmation or override, concluding with official grade dissemination and student diagnostic feedback delivery.

---

## 📄 Research Paper Draft: Section 3.2 Operational Flow & Pipeline Methodology

The following text is pre-formatted for direct inclusion into **Chapter 3 (Methodology / System Design)** of your Capstone Thesis or Academic Research Paper:

### 3.2 System Operational Lifecycle and Activity Decomposition

The operational integrity of the Skill-Based Automated Revalida Assessment System (SARAS) relies on a deterministic-first, asynchronous evaluation pipeline governed by human-in-the-loop administrative oversight. To ensure high concurrency, fault isolation, and objective scoring during high-stakes practical IT examinations, the system decomposes evaluation into discrete, auditable stages. 

As modeled in the UML 2.5 Activity Diagram (**Figure 3.2**), system operations are partitioned across six distinct functional partitions (swimlanes):

#### 3.2.1 Swimlane Architectural Roles and Partitions
1. **Student (Examinee):** Interacts with the presentation layer to authenticate via JSON Web Tokens (JWT), review assigned competency domains, download task starter files, upload practical artifacts, monitor real-time grading progress, and inspect final criterion ratings and diagnostic feedback.
2. **Web Client & API Gateway (React 19 / Laravel 11):** Executes initial client-side format and payload bounds checks (≤ 50 MB), enforces institutional examination policies (verifying session active flags, deadline thresholds, and single-attempt locks), securely archives submission blobs into private storage, and records initial database entities.
3. **Queue & Orchestrator (Redis / Laravel Horizon):** Decouples client HTTP request cycles from computationally intensive evaluation tasks. It manages state transitions across the submission lifecycle (`submitted` → `queued` → `checking` → `checked` → `ai_grading` → `provisional` → `graded`), coordinates evaluation workers, synthesizes prompt payloads, and handles failover heuristics.
4. **Deterministic Evaluator Engine:** The authoritative objective scoring layer. It executes isolated, reproducible structural inspections and execution tests across four practical domains without generative AI variance:
   - *Word Processing (DOCX):* AST heading hierarchy validation, word/paragraph quotas, and structural styling compliance via `python-docx`.
   - *Spreadsheets (XLSX):* Formula presence and syntax checking (e.g., `SUM`, `VLOOKUP`, `IF`), data row counts, and chart object validation via `openpyxl`.
   - *Programming (Code):* Syntax tree parsing, modularity analysis (function/class counts, required imports), and automated unit test suite execution within a secure Judge0 container sandbox.
   - *Databases (SQL):* DDL schema verification (table definitions, attribute constraints), relational foreign key integrity, and DML query validation via `sqlparse`.
5. **AI / LLM Advisory Service (Ollama / Local Inference):** Acts strictly as an asynchronous pedagogical adviser. Utilizing domain-specialized open-source weights (Llama 3.1 for narrative and document evaluation; Qwen 2.5 Coder for programming logic and SQL statements), the service evaluates subjective criteria against instructor rubrics and emits structured JSON payloads containing criterion-level scores, confidence intervals, and qualitative remediation notes.
6. **Faculty Evaluator (Human-in-the-Loop):** The authoritative decision gatekeeper. SARAS enforces an institutional trust boundary: automated AI and heuristic outputs remain strictly *provisional* until an authenticated faculty evaluator reviews the submitted files, deterministic test results, and advisory remarks. The evaluator may either confirm the provisional score or apply an authoritative numerical override with custom pedagogical feedback.

---

### 3.2.2 Detailed Step-by-Step Execution Sequence

The operational workflow follows twenty discrete, sequentially ordered activities:

| Step # | Process Phase | Originating Swimlane | Action Description | State / Data Flow |
| :---: | :--- | :--- | :--- | :--- |
| **1** | Examination Initialization | Faculty | Instructor authors revalida parameters, configures skill areas, sets strict submission cutoffs, defines weighted rubric criteria, and uploads starter files. | Data persisted to `exams`, `rubrics`, `rubric_criteria` tables. |
| **2** | Session Ingress | Student | Examinee authenticates with institutional credentials via JWT and enters the active Revalida portal. | Issues Bearer token; loads authorized exam schema. |
| **3** | Task Ingestion | Student | Examinee reviews instructions, inspects weighted rubric benchmarks, and downloads task starter templates. | Read operation via `GET /exams/{id}/skills/{skill}/starter-file`. |
| **4** | Session Monitoring | Faculty | Faculty monitors cohort ingress, laboratory room allocations, and live student attendance. | Live dashboard telemetry via `GET /faculty/dashboard`. |
| **5** | Deliverable Upload | Student | Examinee completes practical deliverables and uploads output file via the drag-and-drop web interface. | Initiates client file ingestion stream. |
| **6** | Client Pre-validation | Web Client | Client validates file extension allowlist (`.docx`, `.xlsx`, `.sql`, `.py`, `.java`, `.c`) and payload size (≤ 50 MB). | Prevents malformed uploads before network transmission. |
| **—** | Decision Node 1 | Web Client | **[Format & Size Valid?]** Evaluates file validity. | **No:** Displays client error; prompts re-upload.<br>**Yes:** Dispatches HTTP POST payload. |
| **7** | Server Policy Check | API Gateway | Validates that exam is currently `active`, deadline is unexpired, skill is enabled, and submission is not already locked/completed. | Server-side security and integrity barrier. |
| **—** | Decision Node 2 | API Gateway | **[Submission Eligible?]** Verifies examinee eligibility. | **No:** Returns HTTP 422 (Locked / Deadline expired).<br>**Yes:** Proceeds to durable persistence. |
| **8** | Ingestion & Storage | API Gateway | Stores raw file blob in private directory (`storage/app/submissions/{id}/...`) and creates database record. | State: `status = submitted`; audit log recorded. |
| **9** | Queue Dispatch | API Gateway | Dispatches `ProcessGradingJob` to Redis queue broker. | State: `status = queued`; HTTP 202 Accepted to client. |
| **10** | Telemetry Polling | Student | Client initiates non-blocking background polling (`/grading/{id}/status`) to render real-time pipeline progress. | Displays dynamic state tracker to examinee. |
| **11** | Worker Acquisition | Queue Worker | Background daemon dequeues job and acquires an exclusive database lock. | State: `status = checking`. |
| **12** | Deterministic Check Engine | Evaluator Engine | Executes domain-specific parser (python-docx, openpyxl, Judge0, or sqlparse) based on skill domain. | Computes objective rule metrics (syntax, formulas, test cases). |
| **13** | Metric Persistence | Evaluator Engine | Inserts individual check outcomes into `deterministic_checks` table with pass/fail flags and diagnostic telemetry. | State: `status = checked`. |
| **14** | Prompt Synthesis | Queue Worker | Extracts sanitized document/code text, combines with rubric criteria and deterministic summaries, and constructs inference payload. | State: `status = ai_grading`. |
| **—** | Decision Node 3 | Queue Worker | **[Ollama / LLM Responsive?]** Tests local inference daemon health and availability. | **Yes:** Dispatches prompt to local LLM.<br>**No / Timeout:** Diverts to deterministic heuristic fallback. |
| **15A** | LLM Inference | AI Advisory Service | Local LLM (Llama 3.1 or Qwen 2.5 Coder) analyzes submission quality against rubric definitions. | Asynchronous inference execution. |
| **16A** | Advisory Output | AI Advisory Service | Emits structured JSON containing numerical score recommendation, confidence rating, and criterion remarks. | Emits advisory evaluation object. |
| **15B** | Heuristic Fallback Engine | Queue Worker | Calculates deterministic baseline score directly from the ratio of passed deterministic checks: $\text{Score} = 60 + (\text{Ratio} \times 35)$. | Guarantees 100% evaluation continuity during hardware or LLM outages. |
| **17** | Provisional Commit | Queue Worker | Records composite rating in `final_scores` table as `provisional` and routes submission into the faculty review queue. | State: `status = provisional`. |
| **18** | Faculty Audit & Inspection | Faculty | Evaluator reviews student code/files alongside deterministic check results and AI advisory remarks. | Loaded via `GET /faculty/submissions/{id}/review`. |
| **—** | Decision Node 4 | Faculty | **[Faculty Review Decision?]** Faculty evaluates automated findings. | **Accept:** Preserves automated score (`status = confirmed`).<br>**Override:** Adjusts score and adds manual feedback (`status = overridden`). |
| **19** | Official Release | Faculty | Authorizes final grade release; system locks record and dispatches email notifications. | State: `status = graded`; triggers `ScoreReleasedMail`. |
| **20** | Diagnostic Review | Student | Examinee accesses finalized score sheet, criterion breakdown, and faculty comments, with instant PDF rating export. | Terminal state reached (`●` Activity Final). |

---

### 3.2.3 Fault Tolerance and Graceful Degradation Strategy
A key design principle of SARAS is **Zero Pipeline Lockup**. If the local GPU cluster or Ollama inference engine experiences memory exhaustion, network timeouts, or process termination:
1. The orchestrator intercepts the failure via try/catch boundaries within `ProcessGradingJob`.
2. The pipeline automatically branches to the **Deterministic Heuristic Scoring Engine** (Step 15B).
3. The heuristic engine derives an objective provisional score and comprehensive rubric summary based strictly on the ratio of validated deterministic checks.
4. The submission advances to `status = provisional` without halting the review queue, ensuring faculty can review and finalize grades without administrative interruption.

---

## 📑 LaTeX Integration Snippet

Copy and paste the following snippet directly into your LaTeX thesis or research paper manuscript (compatible with IEEE, ACM, Springer, and Elsevier document classes):

```latex
\begin{figure*}[htbp]
  \centering
  \includegraphics[width=\textwidth]{figures/saras-activity-diagram.png}
  \caption{UML 2.5 Activity Diagram depicting the end-to-end operational assessment workflow of the Skill-Based Automated Revalida Assessment System (SARAS). The pipeline delineates student deliverable submission, client/server pre-validation, Redis background queue orchestration, deterministic parsing and sandbox execution (DOCX, XLSX, SQL, and Judge0), fault-tolerant local LLM advisory grading with heuristic failover, and human-in-the-loop faculty score confirmation or override.}
  \label{fig:saras_activity_diagram}
\end{figure*}
```

---

## 💼 Microsoft Word / Google Docs Insertion Guide

1. In Microsoft Word or Google Docs, navigate to **Chapter 3: Methodology / System Design (Section 3.2)**.
2. Click **Insert** > **Pictures** > **This Device...**
3. Select `saras-activity-diagram.png` located in:  
   `c:\Users\gabri\Downloads\SARAS PROTOTYPE\saras-activity-diagram.png`
4. Set Picture Formatting:
   - **Text Wrapping:** `Top and Bottom` (or `In Line with Text`).
   - **Width:** Adjust to fit margins (for standard 1-inch margins, set width to **6.5 inches** or **16.5 cm**; for landscape appendices, set width to **9.0 inches** or **23.0 cm**).
5. Add Caption: Right-click the image, choose **Insert Caption**, label as **Figure 3.2**, and paste the academic caption provided above.

---

## 📊 Mermaid Diagram Code (For Quick Markdown / Web Rendering)

```mermaid
flowchart TD
    classDef student fill:#EFF6FF,stroke:#3B82F6,stroke-width:1.5px,color:#1E40AF;
    classDef gateway fill:#F0F9FF,stroke:#0284C7,stroke-width:1.5px,color:#0369A1;
    classDef queue fill:#EEF2FF,stroke:#4F46E5,stroke-width:1.5px,color:#3730A3;
    classDef engine fill:#F0FDF4,stroke:#059669,stroke-width:1.5px,color:#065F46;
    classDef ai fill:#FAF5FF,stroke:#9333EA,stroke-width:1.5px,color:#6B21A8;
    classDef faculty fill:#FFFBEB,stroke:#D97706,stroke-width:1.5px,color:#92400E;
    classDef decision fill:#FEF3C7,stroke:#D97706,stroke-width:1.5px,color:#92400E;

    subgraph LANE_FACULTY ["Faculty Evaluator (Human-in-the-Loop)"]
        F1["1. Configure Examination & Rubrics"]:::faculty
        F1b["4. Live Session Monitoring"]:::faculty
        F2["18. Audit Submission & Findings"]:::faculty
        D4{"Faculty Review Decision?"}:::decision
        F3["Confirm Score (confirmed)"]:::engine
        F4["Override Score (overridden)"]:::faculty
        F5["19. Release Official Grade (graded)"]:::faculty
    end

    subgraph LANE_STUDENT ["Student (Examinee)"]
        S_INIT(( )) --> S1["2. Authenticate & View Portal"]:::student
        S1 --> S2["3. Inspect Task & Download Starter"]:::student
        S2 --> S3["5. Upload Practical Deliverables"]:::student
        S4["10. Poll Telemetry Status"]:::student
        S5["20. Inspect Rubric Breakdown & PDF"]:::student
        S_FINAL((( )))
    end

    subgraph LANE_GATEWAY ["Web Client & API Gateway"]
        W1["6. Client-Side Format Check"]:::gateway
        D1{"Format & Size Valid?"}:::decision
        W2["7. Server Policy & State Check"]:::gateway
        D2{"Submission Eligible?"}:::decision
        W3["8. Ingest File & Store Blob"]:::gateway
    end

    subgraph LANE_QUEUE ["Queue & Orchestrator"]
        Q1["9. Enqueue ProcessGradingJob"]:::queue
        Q2["11. Worker Dequeue & Lock"]:::queue
        Q3["14. Synthesize AI Context Payload"]:::queue
        D3{"Ollama Available?"}:::decision
        Q_FALL["15B. Deterministic Heuristic Fallback"]:::queue
        Q4["17. Commit Provisional Grade"]:::queue
    end

    subgraph LANE_DETERMINISTIC ["Deterministic Evaluation Engine"]
        E0["12. Deterministic Verification:
        • Word: Headings, count, structure
        • Excel: Formulas, rows, charts
        • Code: Syntax, AST, Judge0 test suite
        • DB: Schema, FKs, SELECT queries"]:::engine
        E1["13. Store Deterministic Metrics"]:::engine
    end

    subgraph LANE_AI ["AI / LLM Advisory Service"]
        A1["15A. Domain LLM Inference:
        • Llama 3.1 / Qwen 2.5 Coder"]:::ai
        A2["16A. Structured Advisory Output:
        • Criteria Score, Confidence, Remarks"]:::ai
    end

    %% Connections
    F1 -.->|Configure DB| W2
    F1 --> F1b
    S3 --> W1
    W1 --> D1
    D1 -- "[No: Invalid]" --> S3
    D1 -- "[Yes: Valid]" --> W2
    W2 --> D2
    D2 -- "[No: Locked/Late]" --> S3
    D2 -- "[Yes: Eligible]" --> W3
    W3 --> Q1
    W3 -.->|Track| S4
    Q1 --> Q2
    Q2 --> E0
    E0 --> E1
    E1 --> Q3
    Q3 --> D3
    D3 -- "[Yes: Responsive]" --> A1
    A1 --> A2
    A2 --> Q4
    D3 -- "[No: Timeout/Offline]" --> Q_FALL
    Q_FALL --> Q4
    Q4 --> F2
    F2 --> D4
    D4 -- "[Accept]" --> F3
    D4 -- "[Override]" --> F4
    F3 --> F5
    F4 --> F5
    F5 -->|Score Released Notification| S5
    S4 -.-> S5
    S5 --> S_FINAL
```

---

## 🎓 2.6 Activity Diagram — Student Interaction Flow
*(Institutional Research Paper Format / SMCC Capstone Style)*

### Graphic Deliverable
![Figure 5. Activity Diagram- Student](./saras-activity-diagram-student.png)

> *Figure 5. Activity Diagram- Student*  
> **Student Interaction Activity Flowchart in SARAS.** This diagram delineates the client-side lifecycle experienced by the student examinee. Starting from institutional authentication via SMCC credentials, the student navigates the central decision juncture to manage profile settings, submit practical deliverables across the four core competency areas (Word Processing, Spreadsheet, Programming, and Database SQL), or monitor evaluation outcomes across three operational states (*Pending / Evaluating*, *Rejected / Locked*, and *Approved / Confirmed*).

### Student Flowchart Activity Reference
1. **Initial Node (`●`):** Examinee accesses the SARAS web portal.
2. **Open SARAS Portal & Ingress:** Enters SMCC ID, email, and password.
3. **Account verified? [Decision]:** Validates account status; if unverified, routes to **Verify Account / Email** before granting access.
4. **Open Student Dashboard:** Renders available revalida examination schedules, skill modules, and starter templates.
5. **What does the student need? [Decision Branch]:**
   - **Branch 1 (Left - Manage Account):** Updates profile or credentials; confirms via **Account Data Updated** and loops back to dashboard or routes to session termination.
   - **Branch 2 (Center - Submit Request):** Selects practical skill:
     - **Word Processing** (`docx_submission`): Validates layout, headings, and paragraph/word limits.
     - **Spreadsheet** (`xlsx_submission`): Validates formulas (`SUM`, `VLOOKUP`, `IF`), data rows, and charts.
     - **Programming** (`code_submission`): Executes syntax validation, modular design checks, and Judge0 sandboxed test cases.
     - **Database (SQL)** (`sql_submission`): Verifies DDL schemas, foreign key integrity, and relational queries.
     - Followed by **Fill Out Required Details** &rarr; **Attach Required Files** ($\le 50\text{ MB}$) &rarr; **Review and Submit Request** &rarr; **Request Record Created** &rarr; **Receive Reference Number** &rarr; **Log out / End Session**.
   - **Branch 3 (Right - Check Request Status):** Evaluates assessment progress via **Check Request Status**:
     - *Pending:* **Pending / Evaluating** (asynchronous automated evaluation underway).
     - *Rejected:* **Rejected / Locked** (invalid format or locked attempt) with resubmission corridor.
     - *Approved:* **Approved / Confirmed** (official rating sheet and rubric score breakdown ready for download).
6. **Activity Final (`◉`):** Concludes at **Log out / End Session**.

---

## 🧑‍🏫 2.7 Activity Diagram — Proctor Workflow
*(Institutional Research Paper Format / SMCC Capstone Style)*

### Graphic Deliverable
![Figure 6. Activity Diagram- Proctor](./saras-activity-diagram-proctor.png)

> *Figure 6. Activity Diagram- Proctor*  
> **UML Activity Diagram of Proctor Invigilation and Submission Audit in SARAS.** This diagram delineates the practical supervision and human-in-the-loop evaluation lifecycle administered by assigned room proctors. Proctors authenticate to manage three operational pathways: (1) workstation attendance and student ID roster verification, (2) live session invigilation across the four skill domains (monitoring time countdowns, addressing technical disconnections, and enforcing strict session lockouts upon deadline expiry), and (3) asynchronous evaluation audits featuring automated check inspections, LLM advisory score confirmation, authoritative manual grade overrides with pedagogical feedback, and final PDF rating sheet release.

### Proctor Activity Reference
1. **Initial Node (`●`):** Staff accesses the proctor ingress portal.
2. **Open SARAS Portal & Ingress:** Enters authorized institutional faculty/proctor credentials.
3. **Role verified? [Decision]:** Validates proctor permissions; if unverified, routes to **Verify Credentials / 2FA** before granting access.
4. **Open Proctor Dashboard:** Renders active examination room allocations and pending review queues.
5. **What does the proctor need? [Decision Branch]:**
   - **Branch 1 (Left - Verify Attendance):** Conducts **Verify Room Attendance** (validating student IDs and workstation station IPs) &rarr; **Attendance Roster Logged** &rarr; returns to dashboard or exits via margin bypass.
   - **Branch 2 (Center - Supervise Active Revalida):** 
     - **Supervise Active Revalida:** Tracks real-time deliverables across 4 skills: Word (`docx_uploads`), Spreadsheet (`xlsx_uploads`), Programming (`code_uploads` in Judge0), and Database (`sql_uploads`).
     - **Live Telemetry & Ingress:** Monitors time countdowns and resolves laboratory workstation issues.
     - **Enforce Deadline & Lock Session:** Closes upload windows and locks submission entities.
     - **Submissions Dispatched to Queue:** Automatically enqueues deliverables for background evaluation.
     - **Session Supervision Concluded:** Signs attendance certificates and cohort logs.
     - **Generate Invigilation Receipt:** Archives supervisory logs and technical incident notes.
   - **Branch 3 (Right - Proctor Grading Queue & Audit):**
     - **Proctor Grading Queue:** Ingests submissions with preliminary deterministic metrics and LLM advisory scores.
     - **Proctor audit? [Decision]:**
       - *Inspect:* Audits granular test cases and LLM reasoning notes; loops to review next.
       - *Violation:* **Flag / Disqualify** marks academic integrity violations or formatting breaches.
       - *Confirm / Override:* **Confirm or Override Score** accepts automated score or applies authoritative grade adjustment with custom pedagogical feedback.
     - **Authorize Grade Release:** Formally dispatches official PDF evaluation rating sheets to examinees.
6. **Activity Final (`◉`):** Concludes at **Log out / End Session**.

---

## 🛡️ 2.8 Activity Diagram — Admin Workflow
*(Institutional Research Paper Format / SMCC Capstone Style)*

### Graphic Deliverable
![Figure 7. Activity Diagram- Admin](./saras-activity-diagram-admin.png)

> *Figure 7. Activity Diagram- Admin*  
> **UML Activity Diagram of Administrative Configuration and System Governance in SARAS.** This diagram models institutional system administration and curriculum provisioning. The administrator authenticates via two-factor verification to govern three central functions: (1) user account provisioning, role assignments (students and proctors), and cohort management, (2) practical Revalida examination authoring spanning four competency domains (Word Processing, Spreadsheet, Programming with Judge0, and Database SQL), starter file distribution, proctor room allocations, and schedule publishing, and (3) system infrastructure telemetry, Redis worker parameters, LLM model selection, and institutional report generation.

### Admin Activity Reference
1. **Initial Node (`●`):** Administrator accesses the central management portal.
2. **Open SARAS Portal & Ingress:** Enters authorized institutional administrator credentials.
3. **Role verified? [Decision]:** Validates administrator permissions via 2FA verification.
4. **Open Admin Dashboard:** Renders administrative configuration consoles and system utilities.
5. **What does the admin need? [Decision Branch]:**
   - **Branch 1 (Left - User & Role Provisioning):** Accesses **Manage Users & Roles** (registers examinees, assigns proctors, manages faculty) &rarr; **Accounts & Roles Updated** &rarr; returns to dashboard or exits via margin bypass.
   - **Branch 2 (Center - Create Revalida Examination):** 
     - **Create Revalida Examination:** Defines term dates, attempt caps, and passing benchmarks.
     - **Configures 4 Skill Benchmark Domains:** Word (`docx_criteria`), Spreadsheet (`xlsx_criteria`), Programming (`code_criteria` with Judge0), and Database (`sql_criteria`).
     - **Upload Starter Files & Assets:** Deploys starter repositories and problem specifications.
     - **Assign Proctors & Lab Rooms:** Delegates proctor invigilators and room allocations.
     - **Publish Examination Schedule:** Activates schedule on student portals and locks timetables.
     - **Exam Session Active & Deployed:** Initiates live revalida availability.
     - **Export Institutional Reports:** Generates cohort analytics, pass rates, and accreditation audit summaries.
   - **Branch 3 (Right - System Engine Settings):**
     - **System Engine Settings:** Configures Redis workers, Judge0 sandboxes, and Ollama LLM endpoints.
     - **System audit? [Decision]:**
       - *Telemetry:* Inspects worker queue health, latency, and GPU RAM.
       - *Auditing:* Audits security logs, failed logins, and system events.
       - *Save:* **Save System Configuration** updates environment parameters and active model weights.
     - **Apply System Updates:** Enforces runtime policies and updates engine configurations.
6. **Activity Final (`◉`):** Concludes at **Log out / End Session**.

---

---

## ⚡ 2.8 Sequence Diagram – Student
*(Research Paper / Capstone Format)*

**Figure 8** models the client-to-backend submission and automated evaluation lifecycle experienced by the examinee. It traces the operational flow from task selection, practical deliverable upload, client-side pre-validation, server ingestion, and asynchronous Redis queueing, through deterministic parsing across four practical competency areas (Word Processing, Spreadsheets, Programming in Judge0, and Database SQL), concluding with LLM-powered rubric advisory draft generation (with deterministic heuristic failover) and provisional score recording.

### Graphic Deliverable
![Figure 8. Sequence Diagram – Student](./saras-sequence-diagram-student.png)

> *Figure 8. Sequence Diagram – Student*  
> **UML 2.5 Sequence Diagram of the Student Assessment Lifecycle in SARAS.** This sequence delineates the temporal interaction between the *Student (Examinee)*, *SARAS Web App (React 19)*, *API Gateway & Ingestion (Laravel 11)*, *Queue & Orchestrator (Redis / Horizon)*, *Deterministic Evaluator (Parsers & Judge0)*, *AI Advisory Engine (Local Ollama / LLM)*, and the persistent *Database*. The sequence encompasses: (1) examination session ingress and starter file retrieval, (2) practical deliverable upload with client format allowlisting and payload size bounds checks ($\le 50\text{ MB}$), (3) private durable storage and asynchronous job dispatch, (4) domain-specific deterministic parsing (`alt` frame: DOCX AST structure, XLSX formulas, Judge0 containerized test suites, and SQL schema verification), and (5) automated prompt synthesis, local LLM qualitative evaluation against instructor rubrics, and failover baseline heuristic calculation during daemon timeouts, concluding with real-time provisional status telemetry.

### Student Execution Sequence Trace

| Step # | Originating Lifeline | Target Lifeline | Message / Interaction Description | Classification | Database Entity / Artifact |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | Student | SARAS Web App | `1. Select active Revalida session` | Synchronous Request | Ingress routing |
| **2** | SARAS Web App | API Gateway | `2. Fetch exam parameters & starter files` | Synchronous Call | Ingress verification |
| **3** | API Gateway | Database | `3. Query authorized exam & rubric criteria` | Query | `exams`, `rubrics` tables |
| **—** | Database | SARAS Web App | `Exam metadata & rubric schema returned` &rarr; `Render starter files` | Return (Dashed) | Examinee instructions |
| **4** | Student | SARAS Web App | `4. Upload deliverable (.docx, .xlsx, code, .sql)` | Synchronous Ingestion | File stream upload |
| **5** | SARAS Web App | SARAS Web App | `5. Client pre-validation (format allowlist & size <= 50MB)` | Self-Call Validation | Client security check |
| **6** | SARAS Web App | API Gateway | `6. Submit deliverable payload (POST /submissions)` | Synchronous HTTP | HTTP POST payload |
| **7** | API Gateway | Database | `7. Validate session window & attempt eligibility` | Query / Validation | `submissions` table |
| **opt** | **API Gateway** | **Storage & Queue** | **File Storage & Queue Ingestion:** | | |
| *8a* | API Gateway | Database / Storage | `8a. Store raw file blob in private directory` | Synchronous Write | `storage/app/submissions/{id}` |
| *8b* | API Gateway | Queue & Orchestrator | `8b. Dispatch grading job to Redis queue` | Asynchronous Push | `status = submitted` |
| **9** | API Gateway | SARAS Web App | `9. HTTP 202 Accepted & tracking reference` | Return (Dashed) | Emits tracking token |
| **10** | SARAS Web App | Student | `10. Display submission queued & tracking reference ID` | Return (Dashed) | UI tracking banner |
| **11** | Queue & Orchestrator | Database | `11. Dequeue grading job & acquire record lock` | Synchronous Lock | `status = checking` |
| **12** | Queue & Orchestrator | Deterministic Evaluator| `12. Dispatch deliverable blob for domain parsing` | Synchronous Dispatch | Worker handover |
| **alt** | **Evaluator** | **Database** | **Skill Domain Deterministic Parsing:** | | |
| *DOCX* | Deterministic Evaluator | Database | `Validate AST heading tree, margins & paragraph quotas` | Synchronous Write | `word_deterministic_checks` |
| *XLSX* | Deterministic Evaluator | Database | `Parse formula syntax (SUM, IF, VLOOKUP) & chart objects` | Synchronous Write | `spreadsheet_deterministic_checks` |
| *Code* | Deterministic Evaluator | Database | `Dispatch to Judge0 sandbox & execute automated unit tests` | Synchronous Write | `code_deterministic_checks` |
| *SQL* | Deterministic Evaluator | Database | `Verify DDL schema, foreign key integrity & test query outputs`| Synchronous Write | `sql_deterministic_checks` |
| **13** | Deterministic Evaluator | Queue & Orchestrator | `13. Return check summary & metric pass ratio` | Return (Dashed) | Checks summary payload |
| **14** | Queue & Orchestrator | Database | `14. Update submission status to "checked"` | Synchronous Write | `status = checked` |
| **15** | Queue & Orchestrator | Queue & Orchestrator | `15. Synthesize prompt (rubric criteria + code/doc extract + check metrics)` | Self-Call Synthesis | Prompt engineering |
| **16** | Queue & Orchestrator | AI Advisory Engine | `16. Request AI advisory evaluation (POST /api/generate)` | Asynchronous Call | Ollama inference request |
| **alt** | **AI / Queue** | **Queue Worker** | **Advisory Inference & Heuristic Failover:** | | |
| *Success* | AI Advisory Engine | Queue & Orchestrator | `Return structured JSON (advisory scores, confidence, remarks)` | Return (Dashed) | Advisory evaluation object |
| *Failover* | Queue & Orchestrator | Queue & Orchestrator | `Deterministic Heuristic Failover: Score = 60 + (Passed/Total * 35)` | Internal Fallback | Fault-tolerant score |
| **17** | Queue & Orchestrator | Database | `17. Record AI advisory ratings & criterion remarks` | Synchronous Write | `ai_assessments` table |
| **18** | Queue & Orchestrator | Database | `18. Commit provisional composite score (status = provisional)` | Synchronous Write | `final_scores (provisional)` |
| **19** | Queue & Orchestrator | SARAS Web App | `19. Publish evaluation state update (status = provisional)` | Return (Dashed) | Real-time WebSocket event |
| **20** | SARAS Web App | Student | `20. Display provisional status (pending proctor review)` | Return (Dashed) | Final student view |

---

## ⚡ 2.9 Sequence Diagram – Admin & Proctor
*(Research Paper / Capstone Format)*

**Figure 9** combines institutional administration and proctor supervision into a unified administrative sequence diagram. It spans: (1) administrator Revalida authoring and competency-domain rubric configuration, (2) proctor ingress and provisional submission queue retrieval, (3) human-in-the-loop score auditing with explicit decision branches for confirmation, manual score override, and academic infraction disqualification, concluding with (4) authoritative grade release locking, audit logging, and automated student notification dissemination.

### Graphic Deliverable
![Figure 9. Sequence Diagram – Admin & Proctor](./saras-sequence-diagram-admin-proctor.png)

> *Figure 9. Sequence Diagram – Admin & Proctor*  
> **UML 2.5 Sequence Diagram of Administrative Governance and Proctor Evaluation in SARAS.** This sequence coordinates the operational interactions of the *Administrator*, *Proctor (Invigilator / Evaluator)*, *SARAS Web Portal*, *Admin & Proctor Service (API Gateway)*, *Rubric & Score Engine*, *Notification Module*, and the relational *Database*. The workflow illustrates: (1) examination scheduling, passing thresholds, attempt limits, and domain-specific rubric criteria setup (`word_rubric_criteria`, `spreadsheet_rubric_criteria`, `code_rubric_criteria`, `sql_rubric_criteria`) followed by proctor room allocations, (2) proctor authentication, room telemetry ingress, and pending provisional submission queue loading, (3) comprehensive human-in-the-loop evaluation (`alt` frame: provisional confirmation, manual point overrides with pedagogical feedback, or academic infraction disqualification), and (4) official grade locking (`status = graded`), automated PDF report generation, and student email alert dispatch.

### Admin & Proctor Execution Sequence Trace

| Step # | Originating Lifeline | Target Lifeline | Message / Interaction Description | Classification | Database Entity / Artifact |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | Admin | SARAS Web Portal | `1. Authenticate & open Admin Console` | Synchronous Request | Admin session authorization |
| **2** | SARAS Web Portal | Admin & Proctor Svc | `2. Define Revalida exam session (schedules, passing score, attempts)` | Synchronous Call | Examination parameters |
| **3** | Admin & Proctor Svc | Database | `3. Initialize examination entity` | Synchronous Write | `exams` table |
| **alt** | **Admin Service** | **Rubric Engine & DB**| **Rubric Configuration by Competency Domain:** | | |
| *Word* | Admin & Proctor Svc | Database | `Configure headings, margins & layout` &rarr; `Commit word rubric criteria` | Multi-stage Call | `word_rubric_criteria` |
| *XLSX* | Admin & Proctor Svc | Database | `Configure formulas & chart rules` &rarr; `Commit spreadsheet rubric criteria` | Multi-stage Call | `spreadsheet_rubric_criteria` |
| *Code* | Admin & Proctor Svc | Database | `Upload test cases & logic weights` &rarr; `Commit code test suite & criteria` | Multi-stage Call | `code_rubric_criteria` |
| *SQL* | Admin & Proctor Svc | Database | `Upload DDL constraints & queries` &rarr; `Commit SQL verification criteria` | Multi-stage Call | `sql_rubric_criteria` |
| **4** | Admin & Proctor Svc | Database | `4. Assign proctors to laboratory rooms & cohorts` | Synchronous Write | `proctor_assignments` table |
| **5** | Admin & Proctor Svc | Admin | `5. Publish examination session` &rarr; `Display "Exam Published & Ready"` | Return (Dashed) | Session state: `active` |
| **6** | Proctor | SARAS Web Portal | `6. Open Proctor Portal` | Synchronous Request | Proctor session ingress |
| **7** | SARAS Web Portal | Admin & Proctor Svc | `7. Request assigned room examinee submissions` | Synchronous Call | Room allocation query |
| **8** | Admin & Proctor Svc | Database | `8. Query pending review queue (status = provisional)` | Query | `submissions` (provisional) |
| **9** | Database | SARAS Web Portal | `9. Return queue list with preliminary scores` &rarr; `Render review queue` | Return (Dashed) | Evaluator dashboard table |
| **10** | Proctor | SARAS Web Portal | `10. Select examinee submission to audit` | User Selection | Ingress to submission sheet |
| **11** | SARAS Web Portal | Rubric & Score Engine | `11. Retrieve submission package (student file, test assertions, AI draft)` | Synchronous Call | Comprehensive audit request |
| **12** | Rubric & Score Engine | Database | `12. Fetch student files, deterministic metrics & AI remarks` | Query | `submission_artifacts` |
| **13** | Rubric & Score Engine | Proctor | `13. Render unified audit sheet with code/doc diff, test logs & AI rationale` | Return (Dashed) | Unified evaluation view |
| **alt** | **Proctor** | **Database** | **Human-in-the-Loop Proctor Audit Decision:** | | |
| *Confirm* | Proctor | Database | `Accept automated recommendation` &rarr; `Set status = confirmed in final_scores` | Multi-stage Call | `final_scores (confirmed)` |
| *Override* | Proctor | Database | `Apply score override & feedback` &rarr; `Record override delta & proctor audit` | Multi-stage Call | `score_overrides & audit_logs` |
| *Infraction*| Proctor | Database | `Flag academic infraction` &rarr; `Set status = disqualified (score = 0)` | Multi-stage Call | `infractions table` |
| **14** | Proctor | Admin & Proctor Svc | `14. Authorize grade release (POST /grades/release)` | Synchronous HTTP | Authorized release trigger |
| **15** | Admin & Proctor Svc | Database | `15. Lock final score record & archive grade sheet (status = graded)` | Synchronous Write | `final_scores (graded/locked)` |
| **16** | Admin & Proctor Svc | Notification Module | `16. Trigger score release notification event` | Internal Dispatch | Notification broker event |
| **17** | Notification Module | Database | `17. Store notifications & dispatch email alerts` | Synchronous Write | `notifications` table |
| **18** | Admin & Proctor Svc | Proctor / Admin | `18. Display grade release confirmation & export cohort analytics` | Return (Dashed) | Concluding audit receipt |

---

### Interactive Browser Viewer
To inspect both diagrams side-by-side with tab-switching, pan, and zoom capabilities, open [`saras-sequence-viewer.html`](./saras-sequence-viewer.html) in your web browser.

