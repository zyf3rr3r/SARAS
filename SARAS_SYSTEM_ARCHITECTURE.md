# 2.3 System Architecture
## Skill-Based Automated Revalida Assessment System (SARAS)

**Document Reference:** Section 2.3 System Architecture  
**System:** Skill-Based Automated Revalida Assessment System (SARAS)  
**Target Output Artifacts:**
- High-Resolution PNG Graphic: [`saras-system-architecture.png`](./saras-system-architecture.png) (2520 × 1710 px, 300 DPI equivalent, publication-ready)
- Scalable Vector Graphic: [`saras-system-architecture.svg`](./saras-system-architecture.svg)
- Interactive HTML Visualizer: [`saras-architecture-viewer.html`](./saras-architecture-viewer.html)

---

## 🖼️ Research Paper Figure

![Figure 2.3: SARAS System Architecture](./saras-system-architecture.png)

### Academic Figure Caption
> **Figure 2.3. SARAS System Architecture — Skill-Based Automated Revalida Assessment System.**  
> The diagram illustrates the end-to-end operational pipeline of SARAS: student examinees, instructors, and administrators interact with the React/Vite/TypeScript Web Application over secure HTTPS. API requests are routed to the Laravel 11 Backend Server, which coordinates file validation, submission tracking, and relational data operations with the Database and File Storage (`.docx`, `.xlsx`, `.sql`, `.py`, `.java`, `.c`). The Evaluation Service serves as the core assessment engine, executing file processing, rubric mapping, score aggregation, and qualitative feedback generation in conjunction with the external AI/LLM Inference Service. Synthesized assessment deliverables are committed back through the Backend to the Database and surfaced to examinees and faculty via dedicated Student and Instructor/Admin Dashboards.

---

## 📄 Research Paper Draft: Section 2.3 System Architecture

The following text is pre-formatted for direct inclusion in Chapter 2 of your Capstone Thesis or Research Paper:

### 2.3 Architectural Overview and Component Decomposition

The Skill-Based Automated Revalida Assessment System (SARAS) is engineered as an automated, rubric-driven, multi-tier evaluation platform designed to assess student practical competency outputs during institutional revalida examinations. SARAS ensures consistent, objective, and timely assessment by coupling deterministic file parsing with criteria-based AI/LLM evaluation.

As delineated in **Figure 2.3**, the system architecture is partitioned into eleven cohesive functional blocks organized across three operational tiers:

#### 1. System Users
The system serves three primary stakeholders:
- **Student (Examinee):** Authenticates into the examination portal, reviews assigned revalida tasks, uploads practical outputs across supported file formats, submits files for grading, and inspects finalized scores and diagnostic feedback.
- **Instructor (Evaluator):** Configures examination requirements, formulates and manages weighted grading rubrics, reviews examinee submissions and automated evaluation results, and inspects aggregated cohort scores.
- **Administrator:** Manages user roles and credentials, provisions examination sessions, configures system-wide settings, and audits compliance reports and logs.

#### 2. Web Application (Frontend Tier)
Developed using **React 19**, **Vite**, and **TypeScript**, the frontend layer delivers a responsive, client-side web interface accessible across standard modern web browsers over HTTPS. Core functional modules include:
- *Authentication Interface* (secure institutional session ingress),
- *Student Dashboard* (revalida assignments, progress telemetry, and results),
- *Instructor/Admin Dashboard* (submission queues, rubric authoring, and analytics),
- *Assessment Instructions Module* (task requirements and rubrics),
- *File Submission Interface* (drag-and-drop file upload with client-side format checks),
- *Results & Feedback Interface* (criterion-level score breakdowns and advisory remarks).

#### 3. Backend Server (API & Business Logic Tier)
Powered by the **Laravel 11 REST API Framework**, the backend functions as the central orchestrator of SARAS. Its core responsibilities encompass:
- Authentication and role-based access control (RBAC),
- Assessment lifecycle management and scheduling,
- Submission lifecycle tracking and state management,
- File validation (MIME-type verification, magic-byte inspection, file size limits),
- Evaluation pipeline orchestration,
- Communication coordination with the relational database and file storage subsystems,
- Secure dispatch and receipt of assessment payloads to and from the Evaluation Service.

#### 4. File Storage Subsystem
A dedicated, isolated file repository responsible for archiving submitted practical exam artifacts and generated evaluation reports. Supported student output formats include:
- Word Processing (`.docx`),
- Spreadsheets and Data Workbooks (`.xlsx`),
- Database Scripts and Schema DDL/DML (`.sql`),
- Multi-language Programming Source Code (`.py`, `.java`, `.c`).
Additionally, the repository securely archives synthesized evaluation artifacts and exportable summary rating sheets.

#### 5. Database Subsystem
An authoritative relational database store managing persistent application state and relational integrity across core entities:
- `Users` (credentials, profiles, institutional roles),
- `Assessments` (revalida tasks, domains, schedules, quotas),
- `Rubrics` (criteria descriptions, performance levels, point weights),
- `Submissions` (student output references, timestamps, attempt tracking),
- `Scores` (criterion marks, aggregate ratings),
- `Feedback` (qualitative diagnostic remarks, recommendations),
- `Logs` (system events and audit trails).

#### 6. Evaluation Service (Core Assessment Engine)
The Evaluation Service constitutes the core analytical engine of SARAS. Upon receiving the student files and corresponding rubric from the Backend Server, the service executes a structured four-stage evaluation pipeline:
1. **File Processing:** Structural parsing and extraction of submitted documents, spreadsheets, SQL scripts, and source code.
2. **Rubric-Based Evaluation:** Alignment of parsed artifacts against instructor-defined rubric criteria and performance levels.
3. **Score Processing:** Calculation of objective point breakdowns and criteria-weighted scores.
4. **Feedback Generation:** Synthesis of constructive qualitative feedback highlighting strengths and areas for remediation.

#### 7. AI / LLM Evaluation Service
An external inference service called strictly by the Evaluation Service. Operating under a strictly bounded evaluation context, the AI/LLM service performs:
- Submission content analysis against rubric performance descriptions,
- Application of evaluation criteria to student solutions,
- Automated evaluation generation with structured score and feedback payloads.
*Boundary Constraint:* The AI/LLM operates strictly as an advisory evaluation component invoked by the Evaluation Service and does not possess direct access to user credentials, database records, or client sessions.

#### 8. Results and Reporting
Following evaluation pipeline execution, the synthesized deliverables—comprising objective scores, detailed evaluation feedback, submission status flags, and structured reports—are returned to the Backend Server as an `Evaluation Result` payload. The backend commits these verified results into the `Database` via the `Store Results` transaction.

#### 9. Student Dashboard
Delivers the examinee-facing portal view. Examinees access finalized numerical scores, multidimensional rubric feedback, and current submission statuses directly derived from the database store.

#### 10. Instructor / Admin Dashboard
Provides authorized faculty and administrators with comprehensive oversight tools:
- In-depth review of student submissions and automated scores,
- Inspection of qualitative AI-generated feedback,
- Generation of academic rating sheets and institutional performance reports,
- Authoring and updating of assessments and evaluation rubrics.

#### 11. Primary System Data Flow
The end-to-end transactional sequence follows a strictly unidirectional, auditable pipeline:
```
STUDENT 
  → WEB APPLICATION 
  → BACKEND SERVER 
  → FILE STORAGE / DATABASE 
  → EVALUATION SERVICE 
  → AI / LLM SERVICE 
  → EVALUATION SERVICE 
  → BACKEND SERVER 
  → DATABASE 
  → STUDENT / INSTRUCTOR DASHBOARD 
  → RESULTS & FEEDBACK
```

---

## 📑 LaTeX Integration Snippet

Copy and paste the following snippet into your LaTeX document (IEEE, ACM, Springer, or Elsevier format):

```latex
\begin{figure*}[htbp]
  \centering
  \includegraphics[width=\textwidth]{figures/saras-system-architecture.png}
  \caption{System architecture and operational workflow of the Skill-Based Automated Revalida Assessment System (SARAS). Student examinees submit practical assessment outputs (.docx, .xlsx, .sql, .py, .java, .c) via the React web application to the Laravel 11 backend server. The Evaluation Service orchestrates file processing and rubric mapping in conjunction with an AI/LLM evaluation service to generate objective scores and qualitative feedback, which are persisted in the database and surfaced via dedicated examinee and faculty dashboards.}
  \label{fig:saras_architecture}
\end{figure*}
```

---

## 💼 Microsoft Word / Google Docs Insertion Guide

1. In Microsoft Word or Google Docs, place your cursor where Section 2.3 should appear.
2. Click **Insert** > **Pictures** > **This Device...**
3. Select `saras-system-architecture.png` from this directory:  
   `c:\Users\gabri\Downloads\SARAS PROTOTYPE\saras-system-architecture.png`
4. Set text wrapping to **In Line with Text** or **Top and Bottom**.
5. Set the picture width to fit your page margins (6.5 inches / 16.5 cm for standard 1-inch margins).
6. Right-click the image, select **Insert Caption...** (Label: *Figure*), and insert the caption provided above.
