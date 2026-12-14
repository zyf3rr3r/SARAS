# Figure 13 — Entity Relationship Diagram (ERD): SARAS Database Design

> **Provisional Manuscript Reference:** November 23, 2026 PDF — **Figure 13. Entity Relationship Diagram: Database Design**  
> **System Name:** Skill-Based Automated Revalida Assessment System (SARAS)  
> **Database Engine:** MySQL 8.0 (Laravel 11 Eloquent ORM Schema)  
> **Primary Artifacts:** [`saras-erd.png`](./saras-erd.png) | [`saras-erd.svg`](./saras-erd.svg)  
> **Obsolete Numbering Notice:** Legacy references to *Figure 9* / *Figure 10* (`saras-erd-fig10.png`) are **obsolete** and superseded by **Figure 13** to match the 29-figure November 23 manuscript numbering.

---

## 1. Architectural Overview

The SARAS Entity Relationship Diagram (**Figure 13**) defines the relational MySQL 8.0 foundation supporting automated practical revalida examinations at Saint Michael College of Caraga (SMCC). The schema guarantees deterministic reproducibility, fail-closed AI advisory evaluation, itemized criterion-level scoring, and append-only audit trails across the **four official manuscript competencies** (**Word Processing**, **Spreadsheet**, **Database**, and **Programming**), while preserving historical `web_development` and `attendance_status` records for backward compatibility (`SARAS_ENABLE_WEB_DEV=false`, `SARAS_ENABLE_ATTENDANCE=false`).

The relational schema is structured into five cohesive functional clusters:
1. **Identity, Four-Role Mapping & Academic Hierarchy:** Maps four canonical institutional account categories (`Student Examinee`, `Proctor Evaluator`, `EDP System Administrator`, `Dean / Program Chair`) across seven preserved internal role strings (`student`, `proctor`, `faculty`, `edp`, `admin`, `dean`, `program_chair`), enforces single-session JWT login (`active_assessment_sessions`, `users.active_session_id`), models multi-department hierarchy (`departments`, `programs`, `courses`), enforces conjunctive department/program scoping and granular default-`false` academic capability flags (`user_access_scopes`), and records immutable audit trails (`audit_logs`).
2. **Revalida Cycles, Physical Lab Logistics & Examinations:** Tracks school-year Revalida cycles (`revalida_cycles`), student cycle enrollments (`student_revalida_assignments`), physical computer laboratories (`rooms`), scheduled seat and proctor allocations (`room_assignments`), and examination configurations (`exams`, `exam_skills`).
3. **Versioned Rubric Engine & Deterministic Test Suites:** Stores version-controlled evaluation rubrics (`rubrics`) with assigned Proctor / explicitly authorized oversight approval gating (`draft`, `approved`, `legacy` — EDP excluded from independent approval), competency criteria (`rubric_criteria`), and unit/request test suites (`test_cases`).
4. **Deliverable Ingestion & Multi-Tier Assessment Pipeline:** Coordinates student submissions (`submissions`, `submission_files` with SHA-256 hashes and provisional `20 MiB` limit), Tier-1 deterministic & sandbox checks (`deterministic_checks`), Tier-2 fail-closed Ollama `Qwen3 8B` evidence evaluation (`ai_assessments`), itemized criterion scores (`submission_criterion_scores`), and Tier-3 authoritative human-validated final scores (`final_scores`).
5. **Immutable Score Adjustment History:** Append-only criterion-level revision history (`score_adjustment_histories`) recording previous/new points, evaluator identity, mandatory justification remarks, and supporting evidence.

---

## 2. Diagram Previews & File Artifacts

| Diagram Name | File Format | Primary Usage |
| :--- | :---: | :--- |
| **Figure 13. ERD: Database Design** | `PNG` | **Synchronized Manuscript Figure** (`saras-erd.png`) |
| **Figure 13. ERD: Database Design** | `SVG` | Lossless scalable vector (`saras-erd.svg`) |
| **Obsolete Legacy File (`saras-erd-fig10.png`)** | `PNG` | *Deprecated — superseded by Figure 13* |

---

## 3. Data Dictionary & Table Definitions

### Cluster 1: Identity, Role Separation & Academic Hierarchy

#### `departments`
Academic colleges and institutional departments (e.g., `CCIS`, `CBA`, `COE`).
- `id` (BIGINT UNSIGNED, **PK**): Unique department identifier.
- `code` (VARCHAR 32, **UNIQUE**): Short department code (e.g., `CCIS`).
- `name` (VARCHAR 255): Full college or department title.
- `is_active` (BOOLEAN): Active status flag (Default: `true`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `programs`
Degree programs belonging to an academic department (e.g., `BSIT`, `BSCS`, `BSIS`, `BLIS`).
- `id` (BIGINT UNSIGNED, **PK**): Unique program identifier.
- `department_id` (BIGINT UNSIGNED, **FK**): Parent department (`departments.id`).
- `code` (VARCHAR 32, **UNIQUE**): Degree program code (e.g., `BSIT`).
- `name` (VARCHAR 255): Full degree program title.
- `is_active` (BOOLEAN): Active status flag (Default: `true`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `courses`
Specific curriculum courses and capstone/revalida subjects under a degree program.
- `id` (BIGINT UNSIGNED, **PK**): Unique course identifier.
- `program_id` (BIGINT UNSIGNED, **FK**): Parent degree program (`programs.id`).
- `code` (VARCHAR 64): Course code (unique per `program_id`).
- `name` (VARCHAR 255): Course title.
- `assessment_type` (VARCHAR 64): Assessment classification (Default: `practical_revalida`).
- `year_level` (VARCHAR 32, NULLABLE): Target year level (`1st Year` to `4th Year`).
- `is_active` (BOOLEAN): Active status flag (Default: `true`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `users`
Core identity table for all institutional actors.
- `id` (BIGINT UNSIGNED, **PK**): Unique user identifier.
- `student_id` (VARCHAR 64, NULLABLE, **UNIQUE**): Official institutional Student ID (for student examinees).
- `name` (VARCHAR 255): Full legal name.
- `email` (VARCHAR 255, **UNIQUE**): Institutional academic email.
- `password` (VARCHAR 255): Bcrypt hashed password string.
- `role` (VARCHAR 50): Internal role identifier (`student`, `proctor`, `faculty`, `edp`, `admin`, `dean`, `program_chair`) mapped to the 4 canonical SARAS account categories.
- `department_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Assigned department (`departments.id`).
- `program_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Assigned degree program (`programs.id`).
- `active_session_id` (VARCHAR 100, NULLABLE): Active JWT session SID enforcing single-session login.
- `created_at` / `updated_at` (TIMESTAMP).

#### `user_access_scopes`
Conjunctive (`AND`) department/program oversight scope assignments and granular academic capability flags for Deans, Program Chairs, and Proctors.
- `id` (BIGINT UNSIGNED, **PK**): Scope record ID.
- `user_id` (BIGINT UNSIGNED, **FK**): Scoped user (`users.id`).
- `department_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped department (`departments.id`).
- `program_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped program (`programs.id`).
- `course_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped course (`courses.id`).
- `revalida_cycle_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped cycle (`revalida_cycles.id`).
- `scope_role` (VARCHAR 32): Scope classification (`oversight` / `proctor`).
- `can_edit_rubrics` (BOOLEAN, **DEFAULT `false`**): Explicit granular authorization for rubric authoring/editing.
- `can_approve_rubrics` (BOOLEAN, **DEFAULT `false`**): Explicit granular authorization for academic rubric approval.
- `can_modify_scores` (BOOLEAN, **DEFAULT `false`**): Explicit granular authorization for score modification.
- `can_validate_scores` (BOOLEAN, **DEFAULT `false`**): Explicit granular authorization for score validation.
- `can_release_results` (BOOLEAN, **DEFAULT `false`**): Explicit granular authorization for official result release.
- `program_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped program (`programs.id`).
- `course_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped course (`courses.id`).
- `revalida_cycle_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Scoped Revalida cycle (`revalida_cycles.id`).
- `scope_role` (VARCHAR 32): Oversight level (Default: `oversight`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `active_assessment_sessions`
Tracks active examinee workstation sessions to enforce single-workstation concurrency and allow Proctor recovery resets.
- `id` (BIGINT UNSIGNED, **PK**): Session ID.
- `student_id` (BIGINT UNSIGNED, **FK**): Examinee user (`users.id`).
- `revalida_cycle_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Associated cycle (`revalida_cycles.id`).
- `exam_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Associated exam (`exams.id`).
- `session_token` (VARCHAR 64, **UNIQUE**): Workstation session UUID token.
- `status` (VARCHAR 32): Session state (`ACTIVE`, `COMPLETED`, `RESET_BY_PROCTOR`, `RESET_BY_ADMIN`, `TERMINATED`).
- `ip_address` (VARCHAR 45, NULLABLE): Workstation IPv4/IPv6 address.
- `device_info` (TEXT, NULLABLE): Browser User-Agent metadata.
- `started_at` / `last_activity_at` / `ended_at` (TIMESTAMP).
- `terminated_by_user_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Staff member who reset/terminated the session (`users.id`).
- `termination_reason` (VARCHAR 255, NULLABLE): Documented recovery reason.

#### `audit_logs`
System-wide compliance and security trail recording administrative actions, pipeline executions, score confirmations, and official result releases.
- `id` (BIGINT UNSIGNED, **PK**): Audit entry ID.
- `user_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Actor triggering the event (`users.id`).
- `action` (VARCHAR 100): Action identifier (`run_checks`, `run_ai_assessment`, `proctor_validation`, `confirm_score`, `release_student_results`, `generate_individual_result_pdf`).
- `resource_type` (VARCHAR 100, NULLABLE): Target entity model (`Submission`, `FinalScore`, `Exam`, `Rubric`).
- `resource_id` (BIGINT UNSIGNED, NULLABLE): Target record primary key.
- `criterion_id` (BIGINT UNSIGNED, NULLABLE): Referenced criterion ID on itemized score adjustments.
- `old_values` (JSON, NULLABLE): Pre-mutation state snapshot.
- `new_values` (JSON, NULLABLE): Post-mutation state snapshot.
- `remark` (TEXT, NULLABLE): Mandatory evaluator justification or action note.
- `supporting_evidence` (TEXT, NULLABLE): Referenced evidence locator.
- `ip_address` (VARCHAR 45, NULLABLE): Client IP address.
- `user_agent` (TEXT, NULLABLE): Client User-Agent header.
- `created_at` / `updated_at` (TIMESTAMP).

---

### Cluster 2: Revalida Cycles, Physical Lab Logistics & Examinations

#### `revalida_cycles`
Defines an institutional Revalida academic cycle (e.g., `SY 2027-2028 2nd Semester`).
- `id` (BIGINT UNSIGNED, **PK**): Cycle ID.
- `school_year_label` (VARCHAR 100, **UNIQUE**): Display label for the cycle.
- `status` (VARCHAR 32): Lifecycle status (`draft`, `active`, `closed`, `archived`).
- `is_active` (BOOLEAN): Active cycle indicator.
- `start_date` / `end_date` (DATE, NULLABLE).
- `created_at` / `updated_at` (TIMESTAMP).

#### `student_revalida_assignments`
Authoritative enrollment linking an examinee to a specific Revalida cycle.
- `id` (BIGINT UNSIGNED, **PK**): Assignment ID.
- `student_id` (BIGINT UNSIGNED, **FK**): Student user (`users.id`).
- `revalida_cycle_id` (BIGINT UNSIGNED, **FK**): Assigned cycle (`revalida_cycles.id`).
- `status` (VARCHAR 32): Enrollment status (`assigned`, `completed`).
- `assigned_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Assigning administrator (`users.id`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `rooms`
Physical computer laboratories equipped for supervised practical examinations.
- `id` (BIGINT UNSIGNED, **PK**): Room ID.
- `name` (VARCHAR 100): Laboratory designation (e.g., `CL-1`, `CL-2`).
- `capacity` (INT): Maximum workstation capacity (Default: `30`).
- `time_slot` (VARCHAR 50, NULLABLE): Default session window.
- `created_at` / `updated_at` (TIMESTAMP).

#### `exams`
Defines a practical Revalida examination session.
- `id` (BIGINT UNSIGNED, **PK**): Exam ID.
- `revalida_cycle_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Parent Revalida cycle (`revalida_cycles.id`).
- `department_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Owning department (`departments.id`).
- `program_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Target degree program (`programs.id`).
- `course_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Target course (`courses.id`).
- `created_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Authoring administrator (`users.id`).
- `name` (VARCHAR 255): Examination title.
- `code` (VARCHAR 50, **UNIQUE**): Unique examination code.
- `year_level` (VARCHAR 32, NULLABLE): Cohort year level (`1st Year` to `4th Year`).
- `semester` (VARCHAR 32, NULLABLE): Academic semester (`1st Semester`, `2nd Semester`).
- `date` (DATE, NULLABLE): Scheduled examination date.
- `deadline` (DATETIME, NULLABLE): Submission cutoff timestamp.
- `status` (ENUM): Lifecycle state (`draft`, `active`, `closed`, `archived`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `exam_skills`
Competency domains enabled on a specific examination.
- `id` (BIGINT UNSIGNED, **PK**): Exam skill ID.
- `exam_id` (BIGINT UNSIGNED, **FK**): Parent exam (`exams.id`).
- `skill_type` (VARCHAR 50): Competency domain (`word`, `spreadsheet`, `programming`, `database`, `web_development`).
- `programming_language` (VARCHAR 32, NULLABLE): Target language for programming tasks (`python`, `java`, `c`).
- `task_description` (TEXT, NULLABLE): Practical instructions for examinees.
- `starter_file_path` / `starter_file_name` (VARCHAR 255, NULLABLE): Optional starter template file.
- `enabled` (BOOLEAN): Competency enabled flag (Default: `true`).
- `created_at` / `updated_at` (TIMESTAMP).

#### `room_assignments`
Maps an examinee to an examination, physical laboratory room, workstation seat, and assigned Proctor Evaluator.
- `id` (BIGINT UNSIGNED, **PK**): Roster assignment ID.
- `exam_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Assigned examination (`exams.id`).
- `room_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Assigned laboratory room (`rooms.id`).
- `student_user_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Linked student account (`users.id`).
- `proctor_user_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Assigned Proctor Evaluator (`users.id`).
- `student_id` (VARCHAR 50, INDEX): Institutional Student ID number.
- `student_name` (VARCHAR 255): Full legal name on the roster.
- `program` / `year_level` / `section` (VARCHAR 50, NULLABLE): Cohort classification.
- `seat_number` (VARCHAR 20, NULLABLE): Assigned lab workstation terminal (e.g., `PC-01`).
- `time_slot` (VARCHAR 50, NULLABLE): Scheduled session window.
- `date` (DATE, NULLABLE): Scheduled examination date.
- `created_at` / `updated_at` (TIMESTAMP).

---

### Cluster 3: Versioned Rubric Engine & Deterministic Test Suites

#### `rubrics`
Version-controlled scoring rubrics requiring administrative approval before exam activation.
- `id` (BIGINT UNSIGNED, **PK**): Rubric ID.
- `exam_id` (BIGINT UNSIGNED, **FK**): Associated examination (`exams.id`).
- `created_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Authoring user (`users.id`).
- `name` / `title` (VARCHAR 255, NULLABLE): Rubric title.
- `version` (INT UNSIGNED): Immutable version number (Default: `1`; increments when edited after submission activity).
- `status` (VARCHAR 32): Approval state (`draft`, `approved`, `legacy`).
- `approved_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Approving administrator or oversight authority (`users.id`).
- `approved_at` (TIMESTAMP, NULLABLE): Approval timestamp.
- `created_at` / `updated_at` (TIMESTAMP).

#### `rubric_criteria`
Individual competency criteria defining weights, point ceilings, and automated evaluation rules.
- `id` (BIGINT UNSIGNED, **PK**): Criterion ID.
- `rubric_id` (BIGINT UNSIGNED, **FK**): Parent rubric (`rubrics.id`).
- `skill_type` (VARCHAR 50): Competency domain (`word`, `spreadsheet`, `programming`, `database`, `web_development`).
- `criterion_code` (VARCHAR 64, NULLABLE): Machine-readable criterion identifier (e.g., `SPR-01`, `WEB-04`).
- `eval_type` (VARCHAR 32): Evaluation mode (`deterministic`, `ai_assisted`, `hybrid`, `manual`).
- `criteria` (VARCHAR 255): Criterion title.
- `description` (TEXT, NULLABLE): Detailed grading specification.
- `rule_config` (JSON, NULLABLE): Structured deterministic rules or isolated Web PHP `runtime_tests`.
- `max_points` (DECIMAL 6,2): Maximum points for this criterion.
- `weight` (DECIMAL 5,2): Percentage weight within the competency (must sum to `100%` per skill for rubric approval).
- `sort_order` (INT): Display order.
- `created_at` / `updated_at` (TIMESTAMP).

#### `test_cases`
Automated I/O test suites for Programming and Database criteria.
- `id` (BIGINT UNSIGNED, **PK**): Test case ID.
- `rubric_criterion_id` (BIGINT UNSIGNED, **FK**): Parent criterion (`rubric_criteria.id`).
- `input` (TEXT, NULLABLE): Standard input (`stdin`) payload.
- `expected_output` (TEXT): Expected standard output (`stdout`) or scalar result.
- `is_hidden` (BOOLEAN): Hidden test case flag (Default: `false`).
- `points` (DECIMAL 5,2): Points allocated to passing this test case.
- `description` (VARCHAR 255, NULLABLE): Test case description.
- `created_at` / `updated_at` (TIMESTAMP).

---

### Cluster 4: Deliverable Ingestion & Multi-Tier Assessment Pipeline

#### `submissions`
Tracks an examinee's submitted work for a specific exam competency, pinned to the exact rubric version active at evaluation.
- `id` (BIGINT UNSIGNED, **PK**): Submission ID.
- `student_id` (BIGINT UNSIGNED, **FK**): Submitting student (`users.id`).
- `exam_id` (BIGINT UNSIGNED, **FK**): Associated examination (`exams.id`).
- `rubric_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Pinned rubric (`rubrics.id`).
- `rubric_version` (INT UNSIGNED, NULLABLE): Pinned rubric version number.
- `skill_area` (VARCHAR 50): Competency domain (`word`, `spreadsheet`, `programming`, `database`, `web_development`).
- `status` (VARCHAR 32): Pipeline status (`submitted`, `queued`, `checking`, `checked`, `ai_grading`, `provisional`, `flagged`, `graded`, `grading_failed`).
- `submitted_at` (TIMESTAMP, NULLABLE): Upload timestamp.
- `created_at` / `updated_at` (TIMESTAMP).

#### `submission_files`
Metadata and integrity hashes for uploaded student deliverable files stored outside the public webroot.
- `id` (BIGINT UNSIGNED, **PK**): File ID.
- `submission_id` (BIGINT UNSIGNED, **FK**): Parent submission (`submissions.id`).
- `file_type` (VARCHAR 50): Validated extension (`docx`, `xlsx`, `sql`, `py`, `java`, `c`, `html`, `css`, `js`, `php`).
- `file_path` (VARCHAR 255): Private storage key.
- `original_name` / `file_name` (VARCHAR 255, NULLABLE): Original filename.
- `file_size` (BIGINT, NULLABLE): Size in bytes.
- `mime_type` (VARCHAR 100, NULLABLE): Verified MIME type.
- `sha256_hash` (VARCHAR 64, NULLABLE): SHA-256 content digest.
- `created_at` / `updated_at` (TIMESTAMP).

#### `deterministic_checks`
Criterion-level deterministic evidence and automated sandbox check outcomes.
- `id` (BIGINT UNSIGNED, **PK**): Check record ID.
- `submission_id` (BIGINT UNSIGNED, **FK**): Parent submission (`submissions.id`).
- `rubric_criterion_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Linked rubric criterion (`rubric_criteria.id`).
- `criterion_code` (VARCHAR 64, NULLABLE): Criterion code (`WP-01`, `SPR-01`, `RUBRIC-MISSING`, etc.).
- `check_type` (VARCHAR 64): Check identifier.
- `eval_type` (VARCHAR 32): Evaluation mode (`deterministic`, `ai`, `hybrid`, `manual`).
- `status` (VARCHAR 32): Legacy check verdict (`passed`, `failed`, `warning`, `skipped`).
- `evaluation_status` (VARCHAR 32): Authoritative state (`MET`, `PARTIAL`, `NOT_MET`, `NEEDS_REVIEW`, `ERROR`).
- `score` (DECIMAL 6,2, NULLABLE): Awarded points (`NULL` when unresolved/awaiting review).
- `max_score` (DECIMAL 6,2): Maximum points for the criterion.
- `ai_recommended_score` / `faculty_override_score` (DECIMAL 6,2, NULLABLE): Tracked AI proposal and Proctor override.
- `details` (JSON, NULLABLE): Structured parser/sandbox evidence payload.
- `parser_version` (VARCHAR 64, NULLABLE): Orchestrator parser version tag.
- `created_at` / `updated_at` (TIMESTAMP).

#### `ai_assessments`
Local Ollama LLM evidence evaluation and qualitative rationale (never invents fallback scores when unavailable).
- `id` (BIGINT UNSIGNED, **PK**): AI assessment ID.
- `submission_id` (BIGINT UNSIGNED, **FK**): Parent submission (`submissions.id`).
- `model_used` (VARCHAR 100): Local Ollama model identifier.
- `status` (VARCHAR 32): Execution state (`completed`, `unavailable`, `error`).
- `score` (DECIMAL 6,2, NULLABLE): Resolved total when all criteria are resolved; `NULL` otherwise.
- `justification` / `feedback` (TEXT, NULLABLE): Evidence-grounded qualitative rationale.
- `rubric_breakdown` (JSON, NULLABLE): Criterion point map.
- `prompt_version` (VARCHAR 64, NULLABLE): Pinned prompt schema version.
- `duration_ms` (DECIMAL 10,2, NULLABLE): Inference latency in milliseconds.
- `error_message` (TEXT, NULLABLE): Recorded failure diagnostic when offline/invalid.
- `assessed_at` (TIMESTAMP, NULLABLE).
- `created_at` / `updated_at` (TIMESTAMP).

#### `submission_criterion_scores`
Authoritative itemized criterion score records from which the submission's total score is derived.
- `id` (BIGINT UNSIGNED, **PK**): Itemized score ID.
- `submission_id` (BIGINT UNSIGNED, **FK**): Parent submission (`submissions.id`).
- `rubric_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Pinned rubric (`rubrics.id`).
- `rubric_version` (INT UNSIGNED): Pinned rubric version.
- `rubric_criterion_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Referenced rubric criterion (`rubric_criteria.id`).
- `criterion_code` (VARCHAR 64, NULLABLE): Criterion code.
- `category` (VARCHAR 64): Competency label.
- `criterion_name` (VARCHAR 255): Criterion title.
- `criterion_description` (TEXT, NULLABLE): Criterion description.
- `eval_type` (VARCHAR 32): Evaluation mode.
- `awarded_points` (DECIMAL 6,2, NULLABLE): Awarded points (`0` to `max_points`, or `NULL` if unresolved).
- `max_points` (DECIMAL 6,2): Criterion point ceiling.
- `criterion_feedback` (TEXT, NULLABLE): Criterion-specific evaluator feedback.
- `source` (VARCHAR 32): Score origin (`deterministic`, `ai_assisted`, `proctor`).
- `evaluated_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Proctor Evaluator (`users.id`).
- `evaluated_at` (TIMESTAMP, NULLABLE).
- `created_at` / `updated_at` (TIMESTAMP).

#### `final_scores`
Authoritative submission score summary derived from `submission_criterion_scores` and gated by explicit Proctor confirmation and release.
- `id` (BIGINT UNSIGNED, **PK**): Final score ID.
- `submission_id` (BIGINT UNSIGNED, **FK**): Parent submission (`submissions.id`).
- `rubric_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Pinned rubric (`rubrics.id`).
- `rubric_version` (INT UNSIGNED, NULLABLE): Pinned rubric version.
- `awarded_points` / `max_points` / `unresolved_points` (DECIMAL 6,2): Derived point totals.
- `rubric_score` / `ai_score` / `proctor_score` / `faculty_score` / `final_score` / `percentage_score` (DECIMAL 6,2, NULLABLE).
- `proctor_feedback` / `faculty_feedback` (TEXT, NULLABLE): Official Proctor Evaluator commentary.
- `reviewed_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Confirming Proctor Evaluator (`users.id`).
- `status` (VARCHAR 32): Disposition (`provisional`, `confirmed`, `overridden`).
- `confirmed_at` (TIMESTAMP, NULLABLE): Timestamp of Proctor confirmation.
- `is_released` (BOOLEAN): Explicit official release flag (Default: `false`).
- `released_at` (TIMESTAMP, NULLABLE): Official release timestamp.
- `released_by` (BIGINT UNSIGNED, **FK**, NULLABLE): Releasing Proctor Evaluator (`users.id`).
- `created_at` / `updated_at` (TIMESTAMP).

---

### Cluster 5: Immutable Score Adjustment History

#### `score_adjustment_histories`
Append-only audit table recording every Proctor criterion score adjustment (model-level immutability guard blocks updates and deletes).
- `id` (BIGINT UNSIGNED, **PK**): History event ID.
- `submission_id` (BIGINT UNSIGNED, **FK**): Parent submission (`submissions.id`).
- `submission_criterion_score_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Adjusted itemized score row (`submission_criterion_scores.id`).
- `rubric_criterion_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Adjusted rubric criterion (`rubric_criteria.id`).
- `criterion_code` (VARCHAR 64, NULLABLE): Criterion code.
- `criterion_name` (VARCHAR 255, NULLABLE): Criterion name snapshot.
- `previous_score` (DECIMAL 6,2, NULLABLE): Prior awarded points.
- `new_score` (DECIMAL 6,2): Newly adjudicated points.
- `max_points` (DECIMAL 6,2, NULLABLE): Criterion point ceiling.
- `evaluator_id` (BIGINT UNSIGNED, **FK**, NULLABLE): Adjudicating Proctor Evaluator (`users.id`).
- `justification` (TEXT): Mandatory written justification for the score change.
- `supporting_evidence` (TEXT, NULLABLE): Cited evidence or artifact reference.
- `created_at` (TIMESTAMP): Immutable event timestamp.

---

## 4. Key Relationships & Cardinality Matrix

| Parent Table (1) | Relational Field | Child Table (N) | Cardinality | Cascade Action |
| :--- | :--- | :--- | :---: | :--- |
| `departments` | `id` $\rightarrow$ `department_id` | `programs` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `programs` | `id` $\rightarrow$ `program_id` | `courses` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `revalida_cycles` | `id` $\rightarrow$ `revalida_cycle_id` | `exams` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `revalida_cycles` | `id` $\rightarrow$ `revalida_cycle_id` | `student_revalida_assignments` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `users` | `id` $\rightarrow$ `student_id` | `submissions` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `users` | `id` $\rightarrow$ `proctor_user_id` | `room_assignments` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `rooms` | `id` $\rightarrow$ `room_id` | `room_assignments` | $1 : 0..*$ | `ON DELETE SET NULL` |
| `exams` | `id` $\rightarrow$ `exam_id` | `exam_skills` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `exams` | `id` $\rightarrow$ `exam_id` | `rubrics` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `exams` | `id` $\rightarrow$ `exam_id` | `submissions` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `rubrics` | `id` $\rightarrow$ `rubric_id` | `rubric_criteria` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `rubric_criteria`| `id` $\rightarrow$ `rubric_criterion_id` | `test_cases` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `submission_files` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `deterministic_checks` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `submission_criterion_scores` | $1 : 1..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `score_adjustment_histories` | $1 : 0..*$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `ai_assessments` | $1 : 0..1$ | `ON DELETE CASCADE` |
| `submissions` | `id` $\rightarrow$ `submission_id` | `final_scores` | $1 : 0..1$ | `ON DELETE CASCADE` |
