# 2.8 Entity Relationship Diagram (ERD) — SARAS Database Design

> **Document Type:** Academic Research Paper / Capstone Manuscript Section 2.8  
> **System Name:** Skill-Based Automated Revalida Assessment System (SARAS)  
> **Database Engine:** PostgreSQL 16 (Laravel 11 Eloquent ORM Schema)  
> **Figures Included:**
> - *Figure 9. Entity Relationship Diagram- Database Design* (Institutional Manuscript Match)
> - *Figure 10. Entity Relationship Diagram – Database Design* (Sequential Follow-up to Figures 8 & 9 Sequence Diagrams)

---

## 1. Architectural Overview

The SARAS Entity Relationship Diagram (ERD) defines the relational foundation supporting multi-skill automated practical revalida examinations. The architecture guarantees deterministic reproducibility, transparent AI evaluation, and immutable proctor audit trails across four core practical skill domains (**Word Processing**, **Spreadsheets**, **Programming**, and **Database Engineering**).

The relational schema is structured into five cohesive functional clusters:
1. **User Security & Authentication Core:** Manages identity, role-based access control (RBAC), Sanctum token authentication, and comprehensive audit logs.
2. **Physical & Academic Infrastructure:** Tracks physical testing rooms, proctors/instructors, scheduled seat allocations, and overall exam lifecycle.
3. **Rubric Engine & Deterministic Test Cases:** Stores versioned hierarchical evaluation rubrics, skill-specific criteria, and deterministic test cases for automated script execution.
4. **Deliverable Ingestion & Multi-Tier Assessment:** Coordinates student submissions, physical file metadata, deterministic syntax/structural validation, generative AI advisory scoring, and final composite grading.
5. **Analytical & Materialized Reporting Views:** Real-time materialized database views supplying high-performance dashboard queries for proctor oversight, institutional accreditation, and batch certificate generation.

---

## 2. Diagram Previews & File Artifacts

| Diagram Name | File Format | Resolution / Size | Primary Usage |
| :--- | :---: | :---: | :--- |
| **Figure 9. ERD – Database Design** | `PNG` | 3480 × 2360 (300 DPI, 375 KB) | **Official Thesis Manuscript Submission** (Direct match with institutional template) |
| **Figure 9. ERD – Database Design** | `SVG` | Scalable Vector (52 KB) | Lossless printing & LaTeX vector compilation |
| **Figure 10. ERD – Database Design** | `PNG` | 3480 × 2360 (300 DPI, 375 KB) | Alternative numbering when following Figures 8 & 9 Sequence Diagrams |
| **Figure 10. ERD – Database Design** | `SVG` | Scalable Vector (52 KB) | Vector format for Figure 10 numbering |
| **Interactive HTML Viewer** | `HTML` | Standalone browser viewer | Dual tab switcher with zoom and high-res downloads |

- **Figure 9 PNG (Local Path):** `c:\Users\gabri\Downloads\SARAS PROTOTYPE\saras-erd.png`
- **Figure 10 PNG (Local Path):** `c:\Users\gabri\Downloads\SARAS PROTOTYPE\saras-erd-fig10.png`
- **Interactive Viewer:** `c:\Users\gabri\Downloads\SARAS PROTOTYPE\saras-erd-viewer.html`

---

## 3. Data Dictionary & Table Definitions

### Cluster 1: User Security & Authentication Core

#### `users`
Core table for all institutional actors (Students, Proctors, Department Admins, System Superadmins).
- `id` (BIGINT, **PK**): Unique user identifier.
- `name` (VARCHAR 255): Full legal name of the user.
- `email` (VARCHAR 255, **UNIQUE**): Institutional academic email.
- `email_verified_at` (TIMESTAMP, NULLABLE): Verification timestamp.
- `password` (VARCHAR 255): Bcrypt hashed password string.
- `role` (VARCHAR 50): Primary role enum (`student`, `proctor`, `admin`, `faculty`).
- `remember_token` (VARCHAR 100, NULLABLE): Session remember token.
- `created_at` / `updated_at` (TIMESTAMP): Record audit timestamps.

#### `roles`
Configurable role catalog for granular role permissions.
- `id` (BIGINT, **PK**): Role ID.
- `name` (VARCHAR 50, **UNIQUE**): Role slug identifier (`admin`, `proctor`, `student`).
- `description` (TEXT, NULLABLE): Administrative description of role permissions.
- `created_at` / `updated_at` (TIMESTAMP).

#### `password_reset_tokens`
Ephemeral tokens for secure self-service password recovery.
- `email` (VARCHAR 255, **PK**): User email address requesting reset.
- `token` (VARCHAR 255): Cryptographic reset hash.
- `created_at` (TIMESTAMP): Issuance timestamp.

#### `personal_access_tokens`
Laravel Sanctum API tokens for secure mobile and desktop client authentication.
- `id` (BIGINT, **PK**): Token primary key.
- `tokenable_id` (BIGINT, **FK**): Polymorphic owner ID (`users.id`).
- `tokenable_type` (VARCHAR 255): Polymorphic class model (`App\Models\User`).
- `name` (VARCHAR 255): Token descriptive name (e.g., `web-session`, `lab-terminal`).
- `token` (VARCHAR 64, **UNIQUE**): SHA-256 hashed API token.
- `abilities` (TEXT, NULLABLE): JSON-encoded scopes and capability list.
- `last_used_at` (TIMESTAMP, NULLABLE): Most recent activity timestamp.
- `expires_at` (TIMESTAMP, NULLABLE): Token validity expiration date.
- `created_at` / `updated_at` (TIMESTAMP).

#### `audit_logs`
Immutable compliance and security log recording every administrative intervention and score override.
- `id` (BIGINT, **PK**): Audit entry ID.
- `user_id` (BIGINT, **FK**, NULLABLE): Actor triggering the event (`users.id`).
- `action` (VARCHAR 100): Action identifier (`login`, `score_override`, `rubric_update`, `file_download`).
- `resource_type` (VARCHAR 100, NULLABLE): Affected model (`final_scores`, `exams`, `submissions`).
- `resource_id` (BIGINT, NULLABLE): Target record primary key.
- `old_values` (JSONB, NULLABLE): Pre-mutation state snapshot.
- `new_values` (JSONB, NULLABLE): Post-mutation state snapshot.
- `ip_address` (VARCHAR 45, NULLABLE): IPv4 / IPv6 client network origin.
- `user_agent` (TEXT, NULLABLE): Client browser or terminal identifier.
- `created_at` (TIMESTAMP): Timestamp of action occurrence.

---

### Cluster 2: Physical & Academic Infrastructure

#### `rooms`
Physical laboratory rooms and testing centers equipped for revalida examinations.
- `id` (BIGINT, **PK**): Room ID.
- `name` (VARCHAR 100): Laboratory designation (e.g., `Lab 301 - IT Network Center`).
- `capacity` (INT): Maximum seated student terminals (Default: 30).
- `time_slot` (VARCHAR 50, NULLABLE): Default session interval (e.g., `08:00 - 11:00 AM`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `instructors`
Faculty members and assigned revalida proctors conducting live laboratory oversight.
- `id` (BIGINT, **PK**): Instructor primary key.
- `name` (VARCHAR 255): Full faculty name.
- `department` (VARCHAR 100, NULLABLE): Academic department (e.g., `College of Computer Studies`).
- `email` (VARCHAR 255, **UNIQUE**): Institutional faculty email.
- `created_at` / `updated_at` (TIMESTAMP).

#### `room_assignments`
Maps examinees to physical computer lab stations, assigned proctors, and attendance records.
- `id` (BIGINT, **PK**): Assignment ID.
- `room_id` (BIGINT, **FK**, NULLABLE): Assigned testing room (`rooms.id`).
- `instructor_id` (BIGINT, **FK**, NULLABLE): Presiding proctor (`instructors.id`).
- `student_id` (VARCHAR 50, INDEX): Institutional student identification number.
- `student_name` (VARCHAR 255): Full examinee student name.
- `section` (VARCHAR 50, NULLABLE): Academic class block / section (e.g., `BSIT-4A`).
- `attendance_status` (VARCHAR 20): Status (`pending`, `present`, `absent`).
- `seat_number` (VARCHAR 20, NULLABLE): Assigned terminal number (e.g., `PC-14`).
- `time_slot` (VARCHAR 50, NULLABLE): Examination session window.
- `date` (DATE, NULLABLE): Scheduled date of practical exam.
- `created_at` / `updated_at` (TIMESTAMP).

#### `exams`
Defines an official Revalida Examination offering.
- `id` (BIGINT, **PK**): Exam ID.
- `created_by` (BIGINT, **FK**, NULLABLE): Administrator who authored the exam (`users.id`).
- `name` (VARCHAR 255): Exam title (e.g., `BSIT Senior Revalida Assessment 2026`).
- `code` (VARCHAR 50, **UNIQUE**): Course or exam code (e.g., `REV-2026-CSIT`).
- `year_level` (VARCHAR 20, NULLABLE): Targeted curriculum cohort (e.g., `4th Year`).
- `date` (DATE, NULLABLE): Examination date.
- `deadline` (DATETIME, NULLABLE): Hard cut-off timestamp for deliverable uploads.
- `status` (ENUM): Lifecycle status (`draft`, `active`, `closed`, `archived`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `exam_skills`
Skill competencies included within a specific revalida exam.
- `id` (BIGINT, **PK**): Exam skill ID.
- `exam_id` (BIGINT, **FK**): Associated exam (`exams.id`).
- `skill_type` (ENUM): Skill domain (`word`, `spreadsheet`, `programming`, `database`).
- `task_description` (TEXT, NULLABLE): Problem statement instructions and specifications.
- `enabled` (BOOLEAN): Active status toggle (Default: `true`).
- `created_at` / `updated_at` (TIMESTAMP).

---

### Cluster 3: Rubric Engine & Automated Testing Engine

#### `rubrics`
Version-controlled scoring rubrics attached to specific revalida examinations.
- `id` (BIGINT, **PK**): Rubric ID.
- `exam_id` (BIGINT, **FK**): Associated exam (`exams.id`).
- `created_by` (BIGINT, **FK**, NULLABLE): Creator admin (`users.id`).
- `name` (VARCHAR 255, NULLABLE): Rubric name (e.g., `BSIT Revalida Standard Rubric v2.1`).
- `version` (INT): Incremental revision number (Default: `1`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `rubric_criteria`
Individual evaluation criteria defining scoring rules, weights, and evaluation engines.
- `id` (BIGINT, **PK**): Criterion ID.
- `rubric_id` (BIGINT, **FK**): Parent rubric (`rubrics.id`).
- `skill_type` (ENUM): Competency area (`word`, `spreadsheet`, `programming`, `database`).
- `eval_type` (VARCHAR 30): Engine tier (`deterministic`, `ai_advisory`, `hybrid`).
- `criteria` (VARCHAR 255): Short criterion name (e.g., `SQL 3NF Normalization & Foreign Key Integrity`).
- `description` (TEXT, NULLABLE): Exhaustive scoring guidelines for human and AI evaluators.
- `rule_config` (JSONB, NULLABLE): Machine-readable execution parameters (e.g., AST regex rules, schema checks).
- `max_points` (DECIMAL 5,2): Maximum score achievable (Default: 10.00).
- `weight` (DECIMAL 5,2): Weighted multiplier within the composite calculation (Default: 1.00).
- `created_at` / `updated_at` (TIMESTAMP).

#### `test_cases`
Automated unit test cases used by deterministic execution sandboxes (e.g., Judge0 / SQL query runners).
- `id` (BIGINT, **PK**): Test case ID.
- `rubric_criterion_id` (BIGINT, **FK**): Target programming/database criterion (`rubric_criteria.id`).
- `input` (TEXT, NULLABLE): Standard input (stdin) provided to examinee code.
- `expected_output` (TEXT): Expected standard output (stdout) or SQL table result set.
- `is_hidden` (BOOLEAN): Hidden test case flag to prevent student hardcoding (Default: `false`).
- `points` (DECIMAL 5,2): Point value allocated to passing this test case.
- `description` (VARCHAR 255, NULLABLE): Test case objective (e.g., `Handles empty array edge case`).
- `created_at` / `updated_at` (TIMESTAMP).

---

### Cluster 4: Deliverable Ingestion & Multi-Tier Assessment Pipeline

#### `submissions`
Central transaction hub tracking a student's deliverable package for a specific practical skill area.
- `id` (BIGINT, **PK**): Submission ID.
- `student_id` (BIGINT, **FK**): Submitting examinee (`users.id`).
- `exam_id` (BIGINT, **FK**): Associated exam (`exams.id`).
- `skill_area` (ENUM): Skill domain (`word`, `spreadsheet`, `programming`, `database`).
- `status` (ENUM): Evaluation lifecycle (`submitted`, `processing`, `checks_done`, `ai_done`, `provisional`, `faculty_review`, `flagged`, `graded`).
- `submitted_at` (TIMESTAMP, NULLABLE): Strict upload timestamp.
- `created_at` / `updated_at` (TIMESTAMP).

#### `submission_files`
Secure binary file attachments representing uploaded student deliverables.
- `id` (BIGINT, **PK**): File record ID.
- `submission_id` (BIGINT, **FK**): Parent submission (`submissions.id`).
- `file_type` (VARCHAR 50): Extension type (`docx`, `xlsx`, `py`, `java`, `sql`, `zip`).
- `file_path` (VARCHAR 255): Encrypted filesystem or cloud storage URI.
- `original_name` (VARCHAR 255, NULLABLE): File name at client upload.
- `file_size` (BIGINT, NULLABLE): Size in bytes.
- `mime_type` (VARCHAR 100, NULLABLE): MIME header verified by gateway magic-number scanner.
- `created_at` / `updated_at` (TIMESTAMP).

#### `deterministic_checks`
Tier-1 static analysis and execution results calculated programmatically without generative AI.
- `id` (BIGINT, **PK**): Check ID.
- `submission_id` (BIGINT, **FK**): Parent submission (`submissions.id`).
- `check_type` (VARCHAR 50): Diagnostic test (`heading_ast_validation`, `formula_parsing`, `test_case_matrix`, `ddl_foreign_key_verification`).
- `status` (ENUM): Execution verdict (`passed`, `failed`, `warning`, `skipped`).
- `details` (JSONB, NULLABLE): Machine-generated diagnostic payload (e.g., failed assertions, AST diffs).
- `score` (DECIMAL 5,2, NULLABLE): Objective point total derived from passed automated tests.
- `created_at` / `updated_at` (TIMESTAMP).

#### `ai_assessments`
Tier-2 generative AI rubric-aligned evaluation and qualitative pedagogical feedback.
- `id` (BIGINT, **PK**): AI assessment ID.
- `submission_id` (BIGINT, **FK**): Parent submission (`submissions.id`).
- `model_used` (VARCHAR 100): Foundation model version (e.g., `gemini-1.5-pro-002`, `gpt-4o`).
- `score` (DECIMAL 5,2, NULLABLE): Advisory score generated by AI according to rubric criteria.
- `confidence` (DECIMAL 5,2, NULLABLE): Model-reported self-consistency / confidence score (0.00 - 1.00).
- `feedback` (TEXT, NULLABLE): Synthesized qualitative commentary and corrective guidance.
- `rubric_breakdown` (JSONB, NULLABLE): Criterion-by-criterion point allocation with rationale.
- `assessed_at` (TIMESTAMP, NULLABLE): Completion timestamp of AI pipeline inference.
- `created_at` / `updated_at` (TIMESTAMP).

#### `final_scores`
Tier-3 composite evaluation record reconciling deterministic, AI advisory, and faculty proctor scores.
- `id` (BIGINT, **PK**): Final score ID.
- `submission_id` (BIGINT, **FK**): Parent submission (`submissions.id`).
- `reviewed_by` (BIGINT, **FK**, NULLABLE): Reviewing proctor or faculty member (`users.id`).
- `rubric_score` (DECIMAL 5,2, NULLABLE): Objective score from Tier-1 deterministic checks.
- `ai_score` (DECIMAL 5,2, NULLABLE): Advisory score from Tier-2 AI evaluator.
- `faculty_score` (DECIMAL 5,2, NULLABLE): Proctor manual score or override.
- `final_score` (DECIMAL 5,2, NULLABLE): Official accredited score after faculty sign-off.
- `faculty_feedback` (TEXT, NULLABLE): Official remarks and proctor audit notes.
- `status` (ENUM): Score disposition (`provisional`, `confirmed`, `overridden`).
- `confirmed_at` (TIMESTAMP, NULLABLE): Date and time of official proctor confirmation.
- `created_at` / `updated_at` (TIMESTAMP).

#### `score_audit_logs`
Detailed mutation history specifically tracking human overrides of AI and automated scores.
- `id` (BIGINT, **PK**): Log entry ID.
- `final_score_id` (BIGINT, **FK**): Affected score record (`final_scores.id`).
- `proctor_id` (BIGINT, **FK**): Proctor performing the manual change (`users.id`).
- `previous_score` (DECIMAL 5,2): Original provisional score before modification.
- `new_score` (DECIMAL 5,2): Proctor adjusted score.
- `override_reason` (TEXT): Mandatory formal justification for grade modification.
- `created_at` (TIMESTAMP): Modification timestamp.

#### `revalida_certificates`
Accredited credential documents issued to students achieving passing scores across all four skill modules.
- `id` (BIGINT, **PK**): Certificate ID.
- `student_id` (BIGINT, **FK**): Passing examinee (`users.id`).
- `exam_id` (BIGINT, **FK**): Associated exam cohort (`exams.id`).
- `certificate_number` (VARCHAR 50, **UNIQUE**): Institutional serial number (e.g., `SARAS-2026-CERT-0891`).
- `composite_grade` (DECIMAL 5,2): Weighted overall revalida score across all competencies.
- `issued_at` (TIMESTAMP): Date of official certificate generation.
- `verification_hash` (VARCHAR 64, **UNIQUE**): Cryptographic SHA-256 seal for QR code public verification.

---

### Cluster 5: Analytical & Materialized Reporting Views

The right column of the diagram hosts specialized database views that consolidate multi-table joins for zero-latency dashboard queries, strictly matching the institutional SMCC thesis template layout.

#### `vw_student_revalida_summary`
Aggregates a student's scores across all four practical skill areas into a single composite view.
- `student_id` (**PK**): Student identification number.
- `exam_id` (**FK**): Associated exam identifier.
- `word_score`: Verified grade in Word Processing competency.
- `spreadsheet_score`: Verified grade in Spreadsheet Automation competency.
- `code_score`: Verified grade in Algorithmic Programming competency.
- `sql_score`: Verified grade in Relational Database Design competency.
- `final_composite_score`: Weighted overall GPA across all four modules.
- `revalida_status`: Final qualification status (`passed`, `failed`, `incomplete`).

#### `vw_skill_performance_analytics`
Cohort-wide competency benchmarks and automated engine fidelity indicators.
- `view_id` (**PK**): Synthetic view row ID.
- `exam_id` (**FK**): Revalida exam reference.
- `skill_area`: Competency area (`word`, `spreadsheet`, `programming`, `database`).
- `avg_deterministic_score`: Mean score generated by deterministic check engines.
- `avg_ai_score`: Mean advisory score provided by AI evaluation models.
- `proctor_override_rate`: Percentage of submissions where human proctors modified AI scores.
- `skill_pass_rate`: Percentage of examinees satisfying the passing threshold.
- `last_calculated_at`: Timestamp of analytical cache refresh.

#### `vw_proctor_audit_discrepancies`
Quality control monitoring view highlighting submissions where proctor score diverged significantly from automated benchmarks.
- `audit_id` (**PK**): Discrepancy report ID.
- `submission_id` (**FK**): Target submission identifier.
- `proctor_id` (**FK**): Faculty reviewer ID.
- `ai_score`: AI proposed advisory score.
- `faculty_score`: Faculty assigned score.
- `score_discrepancy`: Absolute delta $|\text{faculty\_score} - \text{ai\_score}|$.
- `review_status`: Audit disposition (`flagged`, `verified`, `investigation_pending`).
- `reviewed_at`: Proctor sign-off timestamp.

#### `vw_room_attendance_roster`
Real-time physical laboratory roster displaying examinee arrival, terminal numbers, and proctor assignments.
- `roster_id` (**PK**): Roster line ID.
- `room_id` (**FK**): Laboratory room ID.
- `instructor_id` (**FK**): In-charge proctor ID.
- `student_id`: Examinee student ID.
- `student_name`: Examinee legal name.
- `seat_number`: Assigned workstation terminal.
- `attendance_status`: Current attendance (`present`, `absent`, `pending`).
- `exam_code`: Active revalida exam code.

#### `vw_exam_readiness_metrics`
Administrative overview monitoring examination throughput and grading progress.
- `exam_id` (**PK**): Exam identifier.
- `total_enrolled`: Total students registered for the revalida cohort.
- `submitted_count`: Submissions successfully received.
- `checks_completed`: Submissions that have passed deterministic parsing.
- `proctor_reviewed`: Submissions verified and finalized by proctor staff.
- `grades_published`: Submissions with released official grades.
- `passing_percentage`: Proportion of completed submissions meeting institutional passing criteria.

---

## 4. Key Relationships & Cardinality Matrix

| Parent Table (1) | Relational Field | Child Table (N) | Cardinality | Cascade Action |
| :--- | :--- | :--- | :---: | :--- |
| `users` | `id` $\rightarrow$ `created_by` | `exams` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `users` | `id` $\rightarrow$ `created_by` | `rubrics` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `users` | `id` $\rightarrow$ `user_id` | `audit_logs` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `users` | `id` $\rightarrow$ `student_id` | `submissions` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `users` | `id` $\rightarrow$ `reviewed_by` | `final_scores` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `rooms` | `id` $\rightarrow$ `room_id` | `room_assignments` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `instructors` | `id` $\rightarrow$ `instructor_id` | `room_assignments` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `exams` | `id` $\rightarrow$ `exam_id` | `exam_skills` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `exams` | `id` $\rightarrow$ `exam_id` | `rubrics` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `exams` | `id` $\rightarrow$ `exam_id` | `submissions` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `rubrics` | `id` $\rightarrow$ `rubric_id` | `rubric_criteria` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `rubric_criteria`| `id` $\rightarrow$ `rubric_criterion_id` | `test_cases` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `submission_files` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `deterministic_checks` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `ai_assessments` | $1 : 0..1$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `final_scores` | $1 : 1..1$ | `ON DELETE CASCADE` |
| `final_scores` | `id` $\rightarrow$ `final_score_id` | `score_audit_logs` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `revalida_certificates`| $1 : 0..1$ | `ON DELETE RESTRICT` |

---

## 5. Thesis / Manuscript Insertion Instructions

### Inserting into Microsoft Word
1. Navigate to Section **2.8 Entity Relationship Diagram (ERD)** in your thesis manuscript.
2. Click **Insert $\rightarrow$ Pictures $\rightarrow$ This Device...** and choose:
   ```
   c:\Users\gabri\Downloads\SARAS PROTOTYPE\saras-erd.png
   ```
3. Set **Text Wrapping** to **Top and Bottom** or **In Line with Text**.
4. Center the image horizontally. Because the image is rendered at **300 DPI (3480 × 2360)**, it will reproduce with razor-sharp clarity without any text blurriness or pixelation.
5. Apply the standard institutional caption below the diagram:
   > *Figure 9. Entity Relationship Diagram- Database Design*

### Inserting into LaTeX
```latex
\begin{figure}[htbp]
    \centering
    \includegraphics[width=\textwidth]{saras-erd.png}
    \caption{Entity Relationship Diagram- Database Design}
    \label{fig:saras_erd}
\end{figure}
```
*(Or use `\includesvg[width=\textwidth]{saras-erd.svg}` if compiling with `pdflatex --shell-escape` or `lualatex`).*
