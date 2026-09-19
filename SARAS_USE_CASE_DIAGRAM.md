# 2.5 Use Case Diagram
## Skill-Based Automated Revalida Assessment System (SARAS)
**Saint Michael College of Caraga — College of Computing and Information Sciences**

**Document Reference:** Chapter 2: System Analysis and Design — Section 2.5 Use Case Diagram  
**System:** Skill-Based Automated Revalida Assessment System (SARAS)  
**Target Output Artifacts:**
- **High-Resolution Graphic (PNG, 300 DPI):** [`saras-use-case-diagram.png`](./saras-use-case-diagram.png) (Publication-ready academic figure)
- **Literal SMCC Template Figure (PNG, 300 DPI):** [`saras-use-case-diagram-literal.png`](./saras-use-case-diagram-literal.png)
- **Scalable Vector Graphic (SVG):** [`saras-use-case-diagram.svg`](./saras-use-case-diagram.svg)
- **Interactive Multi-Edition Viewer (HTML):** [`saras-use-case-viewer.html`](./saras-use-case-viewer.html) (Pan & Zoom with edition toggle)

---

## 🖼️ Research Paper Figure

![Figure 4: Use Case Diagram](./saras-use-case-diagram.png)

### Academic Figure Caption
> **Figure 4. Use Case Diagram — Skill-Based Automated Revalida Assessment System (SARAS).**  
> The diagram illustrates the functional interaction boundaries between institutional actors and the SARAS core services. The system boundary encapsulates twenty-nine discrete use cases structured across primary student deliverable submissions, competency domain selection (Word Processing, Spreadsheet Analysis, Programming Evaluation, Database Scripts, and Account Maintenance), real-time grading pipeline status tracking, and multi-tiered academic administration (submission validation, deterministic check inspection, provisional score override, rubric criteria management, compliance clearance, and laboratory extension approval).

---

## 📄 Research Paper Draft: Section 2.5 Use Case Diagram & Actor Analysis

The following section is pre-formatted for direct inclusion into **Chapter 2 (System Analysis and Design / Theoretical Framework)** of your Capstone Thesis or Academic Research Paper at Saint Michael College of Caraga (SMCC):

### 2.5 System Use Case Model and Behavioral Specification

To formally delineate the behavioral boundaries and functional services of the **Skill-Based Automated Revalida Assessment System (SARAS)**, a Unified Modeling Language (UML 2.5) Use Case Diagram was formulated (**Figure 4**). The model articulates the relationships between external human actors—comprising student examinees, proctors, evaluators, department heads, and academic executives—and the internal functional components of the assessment platform.

#### 2.5.1 Actor Classifications and Institutional Roles

The operational ecosystem of SARAS identifies six primary stakeholders:

1. **Student (BSIT Examinee):**  
   The primary client actor taking the graduation exit practical examination. The student authenticates via institutional credentials, accepts the academic integrity agreement, uploads practical exam artifacts across the four competency areas (Word, Spreadsheet, Programming, Database), tracks automated pipeline progress, and claims finalized rating sheets.

2. **Faculty / Proctor (Lab Invigilator & Session Controller):**  
   The institutional personnel stationed in the computer laboratories (CL-1, CL-2). The proctor oversees physical lab room attendance, verifies student examinee identity, ensures terminal compliance, manages password assistance, and coordinates emergency exam retakes or session extensions.

3. **Admin / Evaluator (Faculty Evaluator & Panelist):**  
   The authoritative academic decision-maker. Evaluators review student deliverable packages, inspect automated deterministic assertions (syntax, formulas, Judge0 test suite results) alongside AI LLM advisory feedback, add authoritative qualitative remarks, confirm or override provisional scores, and upload validated institutional score sheets.

4. **CCIS Program Chair (Super Admin / Academic Coordinator):**  
   Oversees department-level exam configuration, defines benchmark rubric criteria and domain weights, manages academic calendar deadlines, monitors section-wide performance analytics, and issues cohort notifications.

5. **Finance / Dean (College Dean / Academic Executive):**  
   The executive institutional authority responsible for final academic validation. The Dean reviews evaluation integrity, audits scoring consistency across panels, verifies graduation clearance compliance, and authorizes official revalida certification.

6. **Head EDP / HRDO (Infrastructure & System Coordinator):**  
   The institutional IT and facilities authority. Manages system accounts, user directories, role assignments, digital signature profiles, and approves network infrastructure requests (such as lab Wi-Fi allocations and terminal workstation policies).

---

#### 2.5.2 Functional Use Case Catalog

The functional capabilities within the SARAS boundary are categorized into four logical operational clusters:

##### A. Ingress, Authentication & Account Management
- **Log in:** Gateway authentication use case requiring examinees and staff to enter valid institutional credentials.
  - `<<include>>` **Login Approval:** Validates credentials against institutional user directories and issues secure session tokens.
  - `<<extend>>` **Login Failed:** Exception flow triggered upon invalid credentials, account lockouts, or unverified exam roster entries.
- **Reset Password:** Enables users to self-remediate account access issues.
  - *Specialization:* Integrates with institutional **Gsuite** (`@smccnasipit.edu.ph`) and internal **LMS / SARAS Portal** identity providers.

##### B. Deliverable Submission & Competency Domain Selection
- **Submit Practical Revalida Output:** Primary submission transaction executed by examinees.
  - `<<include>>` **Select Competency Domain:** Directs the examinee to the appropriate assessment track:
    - **Word Processing (.docx):** Document hierarchy, typographic consistency, and structural template compliance.
    - **Spreadsheet Analysis (.xlsx):** Mathematical models, formula syntax (`SUM`, `IF`, `VLOOKUP`), and dynamic range integrity.
    - **Programming Code (.py/.java/.c):** Algorithmic correctness and automated unit test assertions executed via the Judge0 sandbox engine.
    - **Database Script (.sql):** DDL schema normalization (3NF) and relational SQL query correctness.
    - **Request Exam Extension:** Formulates a request for session time adjustments due to hardware interruptions or approved accommodations.
- **Upload Requirements / Supporting Files:** Client-side drag-and-drop file ingestion enforcing strict MIME-type and payload bounds (≤ 50 MB).
- **Sign Academic Integrity Pledge:** Cryptographically logs the student’s acceptance of institutional honesty standards prior to deliverable transmission.

##### C. Progress Tracking & Rating Sheet Dissemination
- **Track Reference Number and Assessment Status:** Non-blocking telemetry interface providing examinees with real-time insight into the multi-stage grading pipeline (`submitted` → `checking` → `ai_grading` → `provisional` → `graded`).
  - `<<include>>` **Receive Real-Time Notifications:** Dispatches transactional status alerts and evaluation milestones to examinees and proctors.
- **Claim Completed Rating Sheet / Score:** Delivers the verified final evaluation summary, criterion breakdown, and downloadable PDF rating sheet.

##### D. Evaluation, Verification & Departmental Administration
- **Review and Validate Submission:** Dedicated evaluator portal for inspecting student deliverables.
  - `<<include>>` **Approve / Reject Request:** Evaluates automated deterministic results and provisional LLM rubric scores.
  - `<<include>>` **Add Remarks and Update Status:** Records evaluator rationale and commits final status transitions.
  - `<<extend>>` (Cross-boundary link to **Word Processing / Practical Deliverables**): Enables authoritative grade overriding when exceptional student output patterns require human pedagogical discretion.
- **Upload Approved File or Rating Sheet:** Commits official endorsed rating rubrics and institutional certification files into durable storage.
- **Manage Rubric Benchmark Criteria:** Authorizes faculty evaluators and program chairs to adjust evaluation criteria, rubric level descriptors, and point weights.
- **Update Evaluation Status:** Manages institutional grading state flags across cohorts.
- **Manage System Notifications:** Broadcasts system-wide announcements, exam schedule alerts, and room maintenance advisories.
- **Verify Revalida Clearance:** Executive gatekeeping use case confirming examinee academic eligibility and completion status.
- **Manage School Reference Data:** Configures institutional master records, sections (`BSIT 4-A`, `BSIT 4-B`), competency definitions, and course catalogues.
- **Manage Accounts, Roles, and Signatures:** Administrative provisioning of user credentials, role-based access control (RBAC) tiers, and verified instructor digital signature assets.
- **Approve Exam Extension:** Authority use case authorizing proctor-submitted time adjustments or emergency laboratory retakes.

---

#### 2.5.3 Use Case Relationship Specifications

| Relationship Type | Source Use Case | Target Use Case | Condition / Stereotype Rationale |
| :--- | :--- | :--- | :--- |
| `<<include>>` | `Log in` | `Login Approval` | Mandatory validation of authentication credentials for every ingress event. |
| `<<extend>>` | `Log in` | `Login Failed` | Executed conditionally when credential assertion or network validation fails. |
| `<<include>>` | `Submit Practical Revalida` | `Select Competency Domain` | Mandatory selection of one of the four IT competency tracks prior to deliverable upload. |
| `<<include>>` | `Select Competency Domain` | `Word Processing (.docx)` | Concrete specialization path for technical documentation assessment deliverables. |
| `<<include>>` | `Track Reference Number` | `Receive Notifications` | Mandatory dispatch of real-time state telemetry updates to polling examinees. |
| `<<include>>` | `Review and Validate Submission`| `Approve / Reject Request` | Authoritative verification gate before final scores can be accepted or revised. |
| `<<include>>` | `Approve / Reject Request` | `Add Remarks and Update Status` | Mandatory pedagogical commentary accompanying final score release. |
| `<<extend>>` | `Add Remarks and Update Status`| `Word Processing / Deliverable` | Discretionary override path allowing evaluators to adjust automated baseline scores. |
| *Generalization* | `Gsuite`, `LMS` | `Reset Password` | Specialized identity provider mechanisms implementing common credential recovery. |

---

## 📑 LaTeX Integration Snippet

Copy and paste the following snippet directly into your LaTeX research paper manuscript (compatible with IEEE, ACM, Springer, and SMCC institutional formatting):

```latex
\begin{figure*}[htbp]
  \centering
  \includegraphics[width=\textwidth]{figures/saras-use-case-diagram.png}
  \caption{Figure 4. UML 2.5 Use Case Diagram delineating the functional scope and actor boundaries of the Skill-Based Automated Revalida Assessment System (SARAS) at Saint Michael College of Caraga. The model depicts primary interactions for examinee deliverable submissions, competency domain selection (Word Processing, Spreadsheets, Programming, and Database scripts), deterministic-first evaluation reviews, score overrides, and executive compliance clearances.}
  \label{fig:saras_use_case_diagram}
\end{figure*}
```
